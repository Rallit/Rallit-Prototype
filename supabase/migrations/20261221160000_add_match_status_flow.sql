-- 매치 현황(MCH-01~04): 결제 없는 참가 흐름, 호스트의 신청 관리, 매치 취소, 인원 미달 결정입니다.
-- 함수만 더하거나 바꿉니다. 테이블 구조는 바꾸지 않고, migration 안에서 행을 지우거나 고치지 않습니다.
--
-- 1. 결제가 없습니다. 호스트가 신청을 수락하면 바로 참가 확정(CONFIRMED)입니다(private.respond_application).
--    봇의 신청 수락 단계(run_mock_bot 3단계)도 이 함수를 부르므로 함께 바뀝니다.
--    제안 수락은 소셜 트랙 migration이 바꿉니다. 그 밖에 입금 대기를 만드는 옛 함수(private.create_demo_activity 등)와
--    이미 있는 입금 대기 행은 아래 상태 정리가 참가 확정으로 바꿉니다.
-- 2. 상태 정리(private.settle_match_status, 지연 처리):
--    - 남아 있는 입금 대기(PAYMENT_PENDING)는 기한 안이고 매치가 시작 전이면 참가 확정으로 바꿉니다.
--    - 신청은 24시간(늦어도 경기 시작) 안에 호스트가 답하지 않으면 만료(EXPIRED)됩니다.
--    private.settle_due_items가 맨 앞에서 부르고, 이 파일의 공개 함수도 먼저 부릅니다.
-- 3. 신청 취소(cancel_match_application): 수락 대기에 더해 참가 확정도 경기 시작 전이면 취소할 수 있습니다.
-- 4. 화면용 공개 함수: 내 매치 현황(list_my_match_status), 신청 수락·거절(respond_to_application),
--    거절 되돌리기(undo_application_rejection), 매치 취소(cancel_match), 인원 미달 결정(decide_underfilled_match).
--    매치 취소 알림은 matches 행이 바뀔 때 알림 트리거(홈 트랙)가 만듭니다. 이 파일은 알림을 직접 만들지 않습니다.

-- ===========================================================================
-- 1. 상태 정리
-- ===========================================================================

create or replace function private.settle_match_status()
returns void
language plpgsql
volatile
set search_path = ''
as $$
begin
  -- 결제가 없어져 입금 대기는 더 생기지 않습니다. 남은 행은 기한 안이면 참가 확정으로 바꿉니다.
  -- (기한이 지난 행은 settle_due_items가 지금처럼 만료로 바꿉니다.)
  update public.match_participants mp
  set status = 'CONFIRMED', status_changed_at = now()
  from public.matches m
  where m.id = mp.match_id
    and mp.status = 'PAYMENT_PENDING'
    and mp.payment_due_at > now()
    and m.status = 'OPEN'
    and m.starts_at > now();

  -- 호스트가 24시간(늦어도 경기 시작) 안에 답하지 않은 신청은 만료됩니다.
  update public.match_participants mp
  set status = 'EXPIRED',
      status_changed_at = least(mp.status_changed_at + interval '24 hours', m.starts_at)
  from public.matches m
  where m.id = mp.match_id
    and mp.status = 'PENDING'
    and mp.source = 'APPLICATION'
    and least(mp.status_changed_at + interval '24 hours', m.starts_at) <= now();
end;
$$;

comment on function private.settle_match_status() is
  '매치 참가 상태 정리: 남은 입금 대기를 확정으로, 24시간 안에 답이 없는 신청을 만료로 바꿉니다.';

-- 지연 처리 본체(20261130025500과 같고 맨 앞에서 private.settle_match_status를 부릅니다).
create or replace function private.settle_due_items()
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  r record;
begin
  -- 0. 매치 참가 상태 정리(남은 입금 대기 확정, 답 없는 신청 만료)
  perform private.settle_match_status();

  -- 1. 응답 기한이 지난 제안은 기한 만료
  update public.match_proposals
  set status = 'EXPIRED', responded_at = respond_by
  where status = 'PENDING' and respond_by <= now();

  -- 2. 경기가 시작될 때까지 수락되지 않은 신청과 입금 기한이 지난 신청은 만료
  update public.match_participants mp
  set status = 'EXPIRED', status_changed_at = m.starts_at
  from public.matches m
  where m.id = mp.match_id
    and mp.status = 'PENDING'
    and m.starts_at <= now();

  update public.match_participants
  set status = 'EXPIRED', status_changed_at = payment_due_at
  where status = 'PAYMENT_PENDING' and payment_due_at <= now();

  -- 3. 확인 기한(48시간)이 지난 확인 대기 결과는 자동 확인하고 포인트를 남깁니다.
  for r in
    select res.id, res.confirm_by
    from public.match_results res
    where res.status = 'PENDING_CONFIRMATION' and res.confirm_by <= now()
    order by res.confirm_by
    for update skip locked
  loop
    update public.match_results
    set status = 'CONFIRMED', confirmed_at = r.confirm_by, auto_confirmed = true
    where id = r.id and status = 'PENDING_CONFIRMATION';
    perform private.record_result_points(r.id, r.confirm_by);
  end loop;

  -- 4. 입력한 사람이 48시간 안에 응답하지 않은 수정 요청은 운영진 확인으로 넘깁니다.
  with expired as (
    update public.match_result_disputes
    set status = 'ADMIN_REVIEW'
    where status = 'AWAITING_SUBMITTER' and respond_by <= now()
    returning result_id
  )
  update public.match_results res
  set status = 'ADMIN_REVIEW'
  from expired e
  where res.id = e.result_id and res.status = 'DISPUTED';

  -- 5. 끝난 일반·랠리 매치는 확정 참가자가 2명 이상(성사된 매치)이면 참가자에게 참여 기록(0점)을 남깁니다.
  --    호스트 혼자 남은 매치는 기록하지 않고, 처리 표시(participation_recorded_at)만 남겨 다시 보지 않습니다.
  with done as (
    update public.matches
    set participation_recorded_at = now()
    where match_type <> 'RANKING'
      and status = 'OPEN'
      and ends_at <= now()
      and participation_recorded_at is null
    returning id, starts_at, ends_at
  )
  insert into public.ranking_points (
    user_id, match_id, played_at, season_month, outcome, opponent_ids, recorded_at
  )
  select
    mp.user_id,
    d.id,
    d.starts_at,
    (date_trunc('month', d.starts_at at time zone 'Asia/Seoul'))::date,
    'PARTICIPATION',
    '{}',
    d.ends_at
  from done d
  join public.match_participants mp on mp.match_id = d.id and mp.status = 'CONFIRMED'
  where (
    select count(*) from public.match_participants c
    where c.match_id = d.id and c.status = 'CONFIRMED'
  ) >= 2
  on conflict (user_id, match_id) do nothing;
end;
$$;

-- ===========================================================================
-- 2. 호스트의 신청 수락·거절 (결제 없음)
-- 수락하면 바로 참가 확정입니다. 모집중이 아니거나, 정원이나 성별 모집 인원이 찼으면 거절합니다(봇이 그대로 씁니다).
-- 화면은 public.respond_to_application을 거치며, 그 함수가 같은 조건을 먼저 확인해 오류로 알립니다.
-- ===========================================================================

-- 성별 모집 인원이 찼으면 안내 문구를, 자리가 있으면 null을 돌려줍니다.
-- 신청 함수(apply_to_match)와 같은 규칙입니다. 모집 인원은 호스트를 뺀 인원이고,
-- 한쪽만 정했으면 다른 쪽은 0명 모집으로 봅니다. 성별을 모르면 자리가 없는 것으로 봅니다.
create or replace function private.gender_slot_full_message(p_card public.match_cards, p_user_id uuid)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_gender text;
  v_limit integer;
  v_taken integer;
begin
  if p_card.recruit_male is null and p_card.recruit_female is null then
    return null;
  end if;

  select pp.gender into v_gender from public.player_profiles pp where pp.user_id = p_user_id;
  if v_gender is null then
    return '성별을 알 수 없어 수락할 수 없어요.';
  end if;

  v_limit := case v_gender
    when 'MALE' then coalesce(p_card.recruit_male, 0)
    else coalesce(p_card.recruit_female, 0)
  end;
  select count(*)::integer into v_taken
  from public.match_participants mp
  join public.player_profiles pp on pp.user_id = mp.user_id
  where mp.match_id = p_card.id
    and mp.user_id <> p_card.host_id
    and pp.gender = v_gender
    and (
      mp.status = 'CONFIRMED'
      or (mp.status = 'PAYMENT_PENDING' and mp.payment_due_at > now())
    );
  if v_taken >= v_limit then
    return case when v_gender = 'MALE'
      then '남자 모집 인원이 다 찼어요.' else '여자 모집 인원이 다 찼어요.' end;
  end if;
  return null;
end;
$$;

create or replace function private.respond_application(
  p_host_id uuid,
  p_match_id uuid,
  p_user_id uuid,
  p_accept boolean,
  p_at timestamptz default now()
)
returns public.match_participants
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_card public.match_cards;
  v_row public.match_participants;
  v_accept boolean := p_accept;
begin
  -- 매치 행을 잠근 뒤 인원을 셉니다. 동시에 수락해도 정원을 넘지 않습니다.
  perform 1 from public.matches m where m.id = p_match_id for update;
  select * into v_card from public.match_cards mc where mc.id = p_match_id;
  if v_card.id is null or v_card.host_id <> p_host_id then
    raise exception '매치를 찾지 못했어요.' using errcode = 'RL005';
  end if;

  select * into v_row
  from public.match_participants mp
  where mp.match_id = p_match_id and mp.user_id = p_user_id
  for update;
  if v_row.id is null or v_row.status <> 'PENDING' then
    raise exception '수락 대기 중인 신청이 없어요.' using errcode = 'RL004';
  end if;

  if v_accept and (
    v_card.match_state <> 'RECRUITING'
    or v_card.active_count >= v_card.capacity
    or private.gender_slot_full_message(v_card, p_user_id) is not null
  ) then
    v_accept := false;
  end if;

  update public.match_participants
  set status = case when v_accept then 'CONFIRMED' else 'REJECTED' end,
      payment_due_at = null,
      paid_at = null,
      status_changed_at = p_at
  where id = v_row.id
  returning * into v_row;
  return v_row;
end;
$$;

-- ===========================================================================
-- 3. 신청 취소: 수락 대기, (남은) 입금 대기, 경기 시작 전의 참가 확정. 호스트는 쓸 수 없습니다.
-- ===========================================================================

create or replace function public.cancel_match_application(p_match_id uuid)
returns public.match_participants
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_row public.match_participants;
begin
  perform private.settle_due_items();

  update public.match_participants mp
  set status = 'CANCELED', status_changed_at = now()
  from public.matches m
  where m.id = mp.match_id
    and mp.match_id = p_match_id
    and mp.user_id = v_uid
    and mp.source <> 'HOST'
    and (
      mp.status in ('PENDING', 'PAYMENT_PENDING')
      or (mp.status = 'CONFIRMED' and m.status = 'OPEN' and m.starts_at > now())
    )
  returning mp.* into v_row;

  if v_row.id is null then
    raise exception '취소할 수 있는 신청이 없어요.' using errcode = 'RL004';
  end if;
  return v_row;
end;
$$;

-- ===========================================================================
-- 4. 내 매치 현황: 내 참가 기록과 매치 카드(공통 기반 칼럼 포함)
-- p_match_id가 없으면 참여 중(수락 대기·확정)인 매치 전부와 7일 안에 끝난 신청을,
-- 있으면 그 매치의 내 기록 한 줄을 돌려줍니다(기간 제한 없음).
-- ===========================================================================

create or replace function public.list_my_match_status(p_match_id uuid default null)
returns table (
  match_id uuid,
  my_status text,
  my_source text,
  is_host boolean,
  status_changed_at timestamptz,
  host_id uuid,
  host_nickname text,
  match_type text,
  format text,
  starts_at timestamptz,
  ends_at timestamptz,
  court_id uuid,
  court_name text,
  court_district text,
  court_note text,
  fee_per_person integer,
  capacity integer,
  ntrp_min numeric,
  ntrp_max numeric,
  confirmed_count integer,
  active_count integer,
  match_state text,
  host_gender text,
  same_gender_only boolean,
  recruit_male integer,
  recruit_female integer,
  preferred_age_groups text[],
  recruit_closes_at timestamptz,
  cancel_reason text,
  cancel_reason_detail text,
  canceled_at timestamptz,
  court_address text,
  court_latitude numeric,
  court_longitude numeric,
  pending_count integer
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := private.current_user_id();
begin
  perform private.settle_due_items();

  return query
  select
    mc.id, mp.status, mp.source, mc.host_id = v_uid, mp.status_changed_at,
    mc.host_id, mc.host_nickname, mc.match_type, mc.format, mc.starts_at, mc.ends_at,
    mc.court_id, mc.court_name, mc.court_district, mc.court_note, mc.fee_per_person,
    mc.capacity, mc.ntrp_min, mc.ntrp_max, mc.confirmed_count, mc.active_count,
    mc.match_state, mc.host_gender, mc.same_gender_only, mc.recruit_male, mc.recruit_female,
    mc.preferred_age_groups, mc.recruit_closes_at, mc.cancel_reason, mc.cancel_reason_detail,
    mc.canceled_at, mc.court_address, mc.court_latitude, mc.court_longitude,
    -- 호스트에게만 수락 대기 신청 수를 셉니다(다른 화면이 배지에 쓸 수 있게 둡니다).
    case
      when mc.host_id = v_uid then (
        select count(*)::integer from public.match_participants a
        where a.match_id = mc.id and a.status = 'PENDING'
      )
      else 0
    end
  from public.match_participants mp
  join public.match_cards mc on mc.id = mp.match_id
  where mp.user_id = v_uid
    and (
      (p_match_id is not null and mc.id = p_match_id)
      or (
        p_match_id is null
        and (
          mp.status in ('PENDING', 'PAYMENT_PENDING', 'CONFIRMED')
          or mp.status_changed_at > now() - interval '7 days'
        )
      )
    )
  order by mc.starts_at;
end;
$$;

-- ===========================================================================
-- 5. 호스트의 신청 관리
-- ===========================================================================

-- 신청 수락·거절. 수락은 모집중이고 정원과 성별 모집 인원에 자리가 남았을 때만 됩니다(아니면 오류로 알립니다).
create or replace function public.respond_to_application(
  p_match_id uuid,
  p_user_id uuid,
  p_accept boolean
)
returns public.match_participants
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_card public.match_cards;
  v_status text;
  v_gender_message text;
begin
  perform private.settle_due_items();

  perform 1 from public.matches m where m.id = p_match_id for update;
  select * into v_card from public.match_cards mc where mc.id = p_match_id;
  if v_card.id is null or v_card.host_id <> v_uid then
    raise exception '내가 연 매치가 아니에요.' using errcode = 'RL005';
  end if;

  select mp.status into v_status
  from public.match_participants mp
  where mp.match_id = p_match_id and mp.user_id = p_user_id;
  if v_status is distinct from 'PENDING' then
    raise exception '이미 처리했거나 만료된 신청이에요.' using errcode = 'RL004';
  end if;

  if p_accept then
    if v_card.match_state = 'CANCELED' then
      raise exception '취소된 매치예요.' using errcode = 'RL004';
    end if;
    if v_card.active_count >= v_card.capacity then
      raise exception '정원이 다 찼어요.' using errcode = 'RL002';
    end if;
    if v_card.match_state <> 'RECRUITING' then
      raise exception '모집이 끝난 매치예요.' using errcode = 'RL004';
    end if;
    v_gender_message := private.gender_slot_full_message(v_card, p_user_id);
    if v_gender_message is not null then
      raise exception '%', v_gender_message using errcode = 'RL002';
    end if;
  end if;

  return private.respond_application(v_uid, p_match_id, p_user_id, p_accept, now());
end;
$$;

-- 방금 거절한 신청을 되돌립니다(거절 스낵바의 [취소]). 다시 수락 대기가 되고 24시간을 새로 셉니다.
-- 거절하고 10분 안에만 됩니다. 매치 행을 먼저 잠가 수락·취소와 동시에 바뀌지 않게 합니다.
create or replace function public.undo_application_rejection(p_match_id uuid, p_user_id uuid)
returns public.match_participants
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_row public.match_participants;
begin
  perform private.settle_due_items();

  perform 1 from public.matches m where m.id = p_match_id for update;

  update public.match_participants mp
  set status = 'PENDING', status_changed_at = now()
  from public.matches m
  where m.id = mp.match_id
    and mp.match_id = p_match_id
    and mp.user_id = p_user_id
    and mp.status = 'REJECTED'
    and mp.source = 'APPLICATION'
    and mp.status_changed_at > now() - interval '10 minutes'
    and m.host_id = v_uid
    and m.status = 'OPEN'
    and m.starts_at > now()
  returning mp.* into v_row;

  if v_row.id is null then
    raise exception '되돌릴 수 있는 거절이 없어요.' using errcode = 'RL004';
  end if;
  return v_row;
end;
$$;

-- ===========================================================================
-- 6. 매치 취소(호스트). 경기 시작 전에만 됩니다.
-- 사유: WEATHER 날씨 문제, COURT_CHANGED 코트 예약 취소 또는 변경, NOT_ENOUGH_PLAYERS 인원 부족,
--       PERSONAL 개인 일정 또는 부상, OTHER 기타(직접 입력, 100자 이내, 꼭 입력).
-- 매치를 먼저 취소 상태로 바꾸고(알림 트리거가 이때 참가자를 봅니다), 답을 기다리던 신청은 만료로 바꿉니다.
-- 참가 확정 행은 그대로 둡니다(취소된 매치의 참가자 목록과 지난 매치에 씁니다).
-- ===========================================================================

create or replace function public.cancel_match(
  p_match_id uuid,
  p_reason text,
  p_detail text default null
)
returns public.matches
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_match public.matches;
  v_detail text := nullif(btrim(coalesce(p_detail, '')), '');
begin
  perform private.settle_due_items();

  if p_reason is null
    or p_reason not in ('WEATHER', 'COURT_CHANGED', 'NOT_ENOUGH_PLAYERS', 'PERSONAL', 'OTHER') then
    raise exception '취소 사유를 골라주세요.' using errcode = 'RL006';
  end if;
  if p_reason = 'OTHER' and v_detail is null then
    raise exception '취소 사유를 입력해주세요.' using errcode = 'RL006';
  end if;
  if char_length(v_detail) > 100 then
    raise exception '취소 사유는 100자까지 쓸 수 있어요.' using errcode = 'RL006';
  end if;

  select * into v_match from public.matches m where m.id = p_match_id for update;
  if v_match.id is null or v_match.host_id <> v_uid then
    raise exception '내가 연 매치가 아니에요.' using errcode = 'RL005';
  end if;
  if v_match.status = 'CANCELED' then
    raise exception '이미 취소한 매치예요.' using errcode = 'RL004';
  end if;
  if v_match.starts_at <= now() then
    raise exception '시작한 매치는 취소할 수 없어요.' using errcode = 'RL004';
  end if;

  update public.matches
  set status = 'CANCELED',
      cancel_reason = p_reason,
      cancel_reason_detail = case when p_reason = 'OTHER' then v_detail end,
      canceled_at = now()
  where id = p_match_id
  returning * into v_match;

  update public.match_participants
  set status = 'EXPIRED', status_changed_at = now()
  where match_id = p_match_id and status in ('PENDING', 'PAYMENT_PENDING');

  return v_match;
end;
$$;

-- ===========================================================================
-- 7. 인원 미달 결정(호스트). 모집 마감 시각이 지났는데 시작 전이고 정원이 안 찼을 때 고릅니다.
-- EXTEND: 마감을 24시간(늦어도 경기 시작) 늘리고 모집을 계속합니다.
-- PROCEED: 지금 확정된 인원으로 정원을 줄여 매치를 확정하고, 남은 신청은 만료로 바꿉니다.
--          경기 결과를 낼 수 있는 인원(복식 4명, 단식·랠리 2명, private.capacity_for)이 모였을 때만 됩니다.
-- 취소는 public.cancel_match(사유 NOT_ENOUGH_PLAYERS)로 합니다.
-- 아무것도 고르지 않으면 모집은 그대로 계속됩니다(자동 연장).
-- ===========================================================================

create or replace function public.decide_underfilled_match(p_match_id uuid, p_decision text)
returns public.matches
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_match public.matches;
  v_card public.match_cards;
begin
  perform private.settle_due_items();

  if p_decision is null or p_decision not in ('EXTEND', 'PROCEED') then
    raise exception '결정을 골라주세요.' using errcode = 'RL006';
  end if;

  select * into v_match from public.matches m where m.id = p_match_id for update;
  if v_match.id is null or v_match.host_id <> v_uid then
    raise exception '내가 연 매치가 아니에요.' using errcode = 'RL005';
  end if;
  select * into v_card from public.match_cards mc where mc.id = p_match_id;
  if v_card.match_state <> 'RECRUITING'
    or v_match.recruit_closes_at is null
    or v_match.recruit_closes_at > now() then
    raise exception '인원 미달 결정을 할 수 있는 매치가 아니에요.' using errcode = 'RL004';
  end if;

  if p_decision = 'EXTEND' then
    update public.matches
    set recruit_closes_at = least(now() + interval '24 hours', starts_at)
    where id = p_match_id
    returning * into v_match;
    return v_match;
  end if;

  if v_card.confirmed_count < private.capacity_for(v_match.format) then
    raise exception '복식은 4명, 단식·랠리는 2명이 모여야 지금 인원으로 진행할 수 있어요.'
      using errcode = 'RL002';
  end if;

  update public.matches
  set capacity = v_card.confirmed_count,
      recruit_male = null,
      recruit_female = null
  where id = p_match_id
  returning * into v_match;

  update public.match_participants
  set status = 'EXPIRED', status_changed_at = now()
  where match_id = p_match_id and status in ('PENDING', 'PAYMENT_PENDING');

  return v_match;
end;
$$;

-- ===========================================================================
-- 8. 실행 권한: 공개 함수는 로그인한 사용자만, private 함수는 아무에게도 주지 않습니다.
-- ===========================================================================

revoke execute on function private.settle_match_status() from public, anon, authenticated;
revoke execute on function private.gender_slot_full_message(public.match_cards, uuid)
  from public, anon, authenticated;
revoke execute on function public.list_my_match_status(uuid) from public, anon;
revoke execute on function public.respond_to_application(uuid, uuid, boolean) from public, anon;
revoke execute on function public.undo_application_rejection(uuid, uuid) from public, anon;
revoke execute on function public.cancel_match(uuid, text, text) from public, anon;
revoke execute on function public.decide_underfilled_match(uuid, text) from public, anon;

grant execute on function public.list_my_match_status(uuid) to authenticated;
grant execute on function public.respond_to_application(uuid, uuid, boolean) to authenticated;
grant execute on function public.undo_application_rejection(uuid, uuid) to authenticated;
grant execute on function public.cancel_match(uuid, text, text) to authenticated;
grant execute on function public.decide_underfilled_match(uuid, text) to authenticated;
