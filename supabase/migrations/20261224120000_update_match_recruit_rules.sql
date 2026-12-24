-- 모집 마감과 인원 미달 규칙을 12-23 결정에 맞게 바꿉니다. 칼럼 3개와 함수·작업만 더하거나 바꾸고, 기존 행은 고치지 않습니다.
--
-- 규칙
-- 1. 정원이 차면(확정 인원 기준) 자동으로 매치 확정입니다(match_cards가 계산). 확정 알림은 알림 트리거가 보냅니다.
-- 2. 1차 마감은 시작 24시간 전입니다. 그때 정원이 안 찼으면 인원 미달로 표시하고 호스트에게 후속 조치를 고르라고 알립니다.
--    모집은 끊기지 않고 최종 마감(시작 1시간 전)까지 이어집니다(recruit_closes_at을 최종 마감으로 늦춤).
-- 3. 시작 3시간 전에도 고르지 않았으면 호스트에게 한 번 더 알립니다.
-- 4. 최종 마감에도 정원이 안 찼으면 확정 게스트가 1명 이상일 때 지금 인원으로 자동 진행하고 전원에게 알리고,
--    0명이면 인원 부족으로 자동 취소하고 호스트에게 알립니다.
-- 5. 매치 확정 뒤 게스트가 취소해 자리가 나면 다시 모집중입니다. 1차 마감이 지난 뒤면 2부터 다시 합니다.
--
-- 예외
-- - 1차 마감이 지난 뒤에 연 매치(시작까지 24시간이 안 남음)는 후속 조치를 묻지 않고 최종 마감 처리만 합니다.
--   시작까지 1시간이 안 남았을 때 연 매치는 자동 처리하지 않고 시작 시각까지 모집합니다.
-- - 시드 플레이어가 연 매치는 확정 게스트가 0명이어도 취소하지 않습니다. 시드 단식 매치의 70%가 게스트 없이 만들어져
--   날마다 취소된 매치가 쌓이고, 시드 플레이어의 지난 매치가 취소 기록으로 채워지기 때문입니다. 최종 마감 뒤에는
--   지금까지처럼 홈 목록에서만 빠지고 시작 시각에 모집 마감이 됩니다.
--
-- 이 규칙은 화면이 함수를 부를 때(지연 처리)와 pg_cron 작업 rallit-settle-matches(5분마다)가 처리합니다.
-- 끄는 방법: select cron.unschedule('rallit-settle-matches');

-- ===========================================================================
-- 1. 인원 미달 단계를 적는 칼럼
-- ===========================================================================

alter table public.matches
  add column if not exists underfilled_at timestamptz,
  add column if not exists underfilled_extended_at timestamptz,
  add column if not exists underfilled_reminded_at timestamptz;

comment on column public.matches.underfilled_at is
  '1차 모집 마감 뒤 인원 미달로 표시한 시각. 정원이 차면 비웁니다.';
comment on column public.matches.underfilled_extended_at is
  '인원 미달에서 호스트가 모집 연장을 고른 시각. 비어 있으면 아직 고르지 않음';
comment on column public.matches.underfilled_reminded_at is
  '인원 미달 후속 조치를 고르라고 시작 3시간 전에 다시 알린 시각';

-- ===========================================================================
-- 2. 모집 마감 기본값
-- ===========================================================================

create or replace function private.set_default_recruit_deadline()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.recruit_closes_at is null then
    if new.starts_at - interval '24 hours' > now() then
      new.recruit_closes_at := new.starts_at - interval '24 hours';
    elsif new.starts_at - interval '1 hour' > now() then
      new.recruit_closes_at := new.starts_at - interval '1 hour';
    end if;
  end if;
  return new;
end;
$$;

comment on function private.set_default_recruit_deadline() is
  '새 매치의 모집 마감을 채웁니다. 1차 마감(시작 24시간 전), 이미 지났으면 최종 마감(시작 1시간 전), 그것도 지났으면 비워 두어 시작 시각까지 모집합니다.';

-- ===========================================================================
-- 3. 인원 미달 처리에 쓰는 도우미
-- ===========================================================================

-- 지금 확정된 인원으로 정원을 줄여 매치를 확정하고, 남은 신청은 만료로 바꿉니다.
-- 매치 상태(모집중/매치 확정)는 match_cards가 확정 인원과 정원으로 계산하므로, 정원을 줄이는 것이 곧 확정입니다.
-- 확정 알림은 알림 트리거(정원이 줄 때)가 보냅니다. 트리거는 한 매치에 한 번만 알리므로, 전에 확정됐다가 다시
-- 모집했던 매치의 참가자에게는 여기서 직접 보냅니다. 부르는 쪽이 매치 행을 먼저 잠급니다.
create or replace function private.proceed_with_confirmed(p_match_id uuid)
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_match public.matches;
  v_confirmed integer;
begin
  select count(*)::integer into v_confirmed
  from public.match_participants mp
  where mp.match_id = p_match_id and mp.status = 'CONFIRMED';

  update public.matches
  set capacity = v_confirmed,
      recruit_male = null,
      recruit_female = null,
      underfilled_at = null,
      underfilled_extended_at = null,
      underfilled_reminded_at = null
  where id = p_match_id
  returning * into v_match;

  update public.match_participants
  set status = 'EXPIRED', status_changed_at = now()
  where match_id = p_match_id and status in ('PENDING', 'PAYMENT_PENDING');

  perform private.notify(
    mp.user_id,
    case when mp.user_id = v_match.host_id then 'HOSTING' else 'PARTICIPATION' end,
    'MATCH_CONFIRMED',
    '매치가 확정됐어요',
    private.notification_match_summary(p_match_id),
    null,
    p_match_id
  )
  from public.match_participants mp
  where mp.match_id = p_match_id
    and mp.status = 'CONFIRMED'
    and not exists (
      select 1 from public.notifications n
      where n.user_id = mp.user_id
        and n.match_id = p_match_id
        and n.type = 'MATCH_CONFIRMED'
        and n.created_at = now()
    );
end;
$$;

-- 1차 마감이 지난 매치를 정리합니다(1차 마감 표시, 다시 알림, 최종 마감).
-- 거의 모든 공개 함수가 이 정리를 먼저 부르므로, 바꿀 것이 있는 매치만 골라 잠급니다.
-- 같은 매치를 동시에 정리하면 뒤에 온 쪽이 기다렸다가 바뀐 값을 보고 지나갑니다(알림은 한 번만).
create or replace function private.settle_underfilled_matches()
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  r record;
  v_confirmed integer;
begin
  for r in
    select m.id, m.host_id, m.capacity, m.starts_at, m.created_at,
      m.underfilled_at, m.underfilled_extended_at, m.underfilled_reminded_at,
      least(coalesce(m.recruit_closes_at, m.starts_at), m.starts_at - interval '24 hours') as first_deadline,
      m.starts_at - interval '1 hour' as final_deadline
    from public.matches m
    cross join lateral (
      select count(*) as confirmed
      from public.match_participants mp
      where mp.match_id = m.id and mp.status = 'CONFIRMED'
    ) c
    where m.status = 'OPEN'
      and m.starts_at > now()
      and least(coalesce(m.recruit_closes_at, m.starts_at), m.starts_at - interval '24 hours') <= now()
      and case
        when c.confirmed >= m.capacity then m.underfilled_at is not null
        when m.starts_at - interval '1 hour' <= now() then
          m.created_at < m.starts_at - interval '1 hour'
          and (c.confirmed >= 2 or not private.is_seed(m.host_id))
        when m.underfilled_at is null then
          m.created_at < least(coalesce(m.recruit_closes_at, m.starts_at), m.starts_at - interval '24 hours')
        else m.underfilled_extended_at is null
          and m.underfilled_reminded_at is null
          and m.starts_at - interval '3 hours' <= now()
      end
    order by m.id
    for update of m
  loop
    -- 행을 잠근 뒤에 인원을 셉니다. 동시에 수락된 신청까지 봅니다.
    select count(*)::integer into v_confirmed
    from public.match_participants mp
    where mp.match_id = r.id and mp.status = 'CONFIRMED';

    if v_confirmed >= r.capacity then
      -- 정원이 찼습니다. 다시 자리가 나면 1차 마감부터 다시 하도록 표시를 비웁니다.
      if r.underfilled_at is not null then
        update public.matches
        set underfilled_at = null, underfilled_extended_at = null, underfilled_reminded_at = null
        where id = r.id;
      end if;

    elsif r.final_deadline <= now() then
      -- 최종 마감. 시작 1시간 안에 연 매치는 그대로 둡니다.
      if r.created_at >= r.final_deadline then
        continue;
      elsif v_confirmed >= 2 then
        perform private.proceed_with_confirmed(r.id);
      elsif not private.is_seed(r.host_id) then
        -- 매치를 먼저 취소로 바꿔야 알림 트리거가 답을 기다리던 신청자에게도 알립니다(cancel_match와 같은 순서).
        update public.matches
        set status = 'CANCELED',
            cancel_reason = 'NOT_ENOUGH_PLAYERS',
            cancel_reason_detail = null,
            canceled_at = now()
        where id = r.id;
        update public.match_participants
        set status = 'EXPIRED', status_changed_at = now()
        where match_id = r.id and status in ('PENDING', 'PAYMENT_PENDING');
        perform private.notify(
          r.host_id, 'HOSTING', 'MATCH_AUTO_CANCELED',
          '인원이 모이지 않아 매치가 취소됐어요',
          private.notification_match_summary(r.id), null, r.id
        );
      end if;

    elsif r.created_at < r.first_deadline and r.underfilled_at is null then
      -- 1차 마감. 모집은 최종 마감까지 이어 가고 호스트에게 알립니다.
      -- 이미 시작 3시간 안이면(확정됐다가 자리가 난 매치) 다시 알림은 따로 보내지 않습니다.
      update public.matches
      set underfilled_at = now(),
          underfilled_extended_at = null,
          underfilled_reminded_at =
            case when r.starts_at - interval '3 hours' <= now() then now() end,
          recruit_closes_at = r.final_deadline
      where id = r.id;
      perform private.notify(
        r.host_id, 'HOSTING', 'MATCH_UNDERFILLED',
        '인원이 모이지 않았어요. 어떻게 할까요?',
        private.notification_match_summary(r.id), null, r.id
      );

    elsif r.underfilled_at is not null
      and r.underfilled_extended_at is null
      and r.underfilled_reminded_at is null
      and r.starts_at - interval '3 hours' <= now() then
      -- 시작 3시간 전까지 고르지 않았으면 한 번 더 알립니다.
      update public.matches set underfilled_reminded_at = now() where id = r.id;
      perform private.notify(
        r.host_id, 'HOSTING', 'MATCH_UNDERFILLED',
        '아직 인원이 부족해요. 어떻게 할까요?',
        private.notification_match_summary(r.id), null, r.id
      );
    end if;
  end loop;
end;
$$;

comment on function private.settle_underfilled_matches() is
  '인원 미달 매치 정리: 1차 마감 표시와 알림, 시작 3시간 전 다시 알림, 최종 마감의 자동 진행·자동 취소.';

-- ===========================================================================
-- 4. 상태 정리: 20261222100000의 내용에서 24시간 자동 연장을 인원 미달 처리로 바꿉니다.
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

  -- 모집 마감이 지난 인원 미달 매치를 정리합니다.
  perform private.settle_underfilled_matches();

  -- 취소됐거나 정원이 찼거나 시작한 매치로 보낸 응답 대기 제안은 닫습니다.
  update public.match_proposals p
  set status = 'CANCELED', responded_at = now()
  from public.match_cards mc
  where mc.id = p.match_id
    and p.status = 'PENDING'
    and p.mode = 'EXISTING_MATCH'
    and mc.match_state in ('CANCELED', 'CONFIRMED', 'CLOSED', 'FINISHED');
end;
$$;

comment on function private.settle_match_status() is
  '매치 참가 상태 정리: 남은 입금 대기 확정, 답 없는 신청 만료, 인원 미달 매치 정리, 끝난 매치의 제안 닫기.';

-- ===========================================================================
-- 5. 인원 미달 결정(호스트)
-- EXTEND: 최종 마감(시작 1시간 전)까지 모집을 계속합니다. 그때도 정원이 안 차면 자동 처리합니다.
-- PROCEED: 확정 게스트가 1명 이상이면 지금 인원으로 정원을 줄여 매치를 확정합니다.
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
  if v_card.match_state <> 'RECRUITING' or v_match.underfilled_at is null then
    raise exception '인원 미달 결정을 할 수 있는 매치가 아니에요.' using errcode = 'RL004';
  end if;

  if p_decision = 'EXTEND' then
    update public.matches
    set underfilled_extended_at = now()
    where id = p_match_id
    returning * into v_match;
    return v_match;
  end if;

  if v_card.confirmed_count < 2 then
    raise exception '확정된 참가자가 2명 이상이어야 지금 인원으로 진행할 수 있어요.'
      using errcode = 'RL002';
  end if;

  perform private.proceed_with_confirmed(p_match_id);
  select * into v_match from public.matches m where m.id = p_match_id;
  return v_match;
end;
$$;

-- ===========================================================================
-- 6. 내 매치 현황: list_my_match_status(배포된 화면이 쓰므로 그대로 둠)에 인원 미달 단계를 더한 함수입니다.
-- underfilled_state: 인원 미달이 아니면 null, UNDECIDED(호스트가 고르기 전), EXTENDED(호스트가 모집 연장을 고름)
-- ===========================================================================

create or replace function public.list_my_match_progress(p_match_id uuid default null)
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
  pending_count integer,
  underfilled_state text
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  -- list_my_match_status도 상태를 정리하지만, 같은 조회에서 함께 읽는 matches는 정리하기 전 값이라 먼저 정리합니다.
  perform private.current_user_id();
  perform private.settle_due_items();

  return query
  select
    s.*,
    case
      when s.match_state <> 'RECRUITING' or m.underfilled_at is null then null
      when m.underfilled_extended_at is null then 'UNDECIDED'
      else 'EXTENDED'
    end
  from public.list_my_match_status(p_match_id) s
  join public.matches m on m.id = s.match_id
  order by s.starts_at;
end;
$$;

comment on function public.list_my_match_progress(uuid) is
  '내 매치 현황: list_my_match_status의 값에 인원 미달 단계(underfilled_state)를 더해 돌려줍니다.';

-- ===========================================================================
-- 7. 실행 권한과 작업
-- ===========================================================================

revoke execute on function private.set_default_recruit_deadline() from public, anon, authenticated;
revoke execute on function private.proceed_with_confirmed(uuid) from public, anon, authenticated;
revoke execute on function private.settle_underfilled_matches() from public, anon, authenticated;
revoke execute on function private.settle_match_status() from public, anon, authenticated;

revoke execute on function public.decide_underfilled_match(uuid, text) from public, anon;
revoke execute on function public.list_my_match_progress(uuid) from public, anon;
grant execute on function public.decide_underfilled_match(uuid, text) to authenticated;
grant execute on function public.list_my_match_progress(uuid) to authenticated;

-- 5분마다 정리합니다. 봇 작업(rallit-mock-bot, 0·5·10분…)과 겹치지 않게 2분에 시작합니다.
-- 봇을 끈 뒤에도 마감 알림과 자동 처리가 제때 되도록 따로 둡니다. 같은 이름의 작업이 있으면 바꿔서 하나만 남깁니다.
select cron.schedule(
  'rallit-settle-matches',
  '2-59/5 * * * *',
  'select private.settle_match_status()'
);
