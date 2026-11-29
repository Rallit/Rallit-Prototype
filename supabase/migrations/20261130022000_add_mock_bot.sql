-- 시드 플레이어 봇: 가짜 플레이어(시드 플레이어)가 실제 사용자(테스터)에게 반응합니다.
-- 테스터 혼자서도 제안 -> 수락 -> 입금 -> 결과 입력·확인 -> 랭킹 흐름을 끝까지 체험할 수 있게 합니다.
--
-- 1. 화면용 공개 함수(제안 수락·거절, 입금, 결과 입력·확인·이의 제기, 수정 요청 응답)의 본문을
--    private 함수(대상 사용자와 시각을 인자로 받음)로 옮기고, 공개 함수와 봇이 함께 씁니다.
--    공개 함수의 동작과 권한은 그대로입니다.
-- 2. 호스트의 신청 수락·거절(private.respond_application)을 더합니다. 화면용 공개 함수는 아직 없습니다.
-- 3. 봇 본체 private.run_mock_bot()을 pg_cron 작업 rallit-mock-bot이 5분마다 부릅니다.
--    반응 시각은 대상 행 id로 정해지는 결정적 난수(private.seed_rand)라 몇 번을 실행해도 같은 결정이
--    같은 시각에 나옵니다. 밤(서울 23시~8시)에는 다음 아침으로 미루고, 기한이 있으면 그 안에서 반응합니다.
-- 봇은 시드 플레이어(id 5eed0000-, 이메일 @seed.rallit.invalid)로만 행동합니다.
-- 끄는 방법: select cron.unschedule('rallit-mock-bot');

-- ===========================================================================
-- 공개 함수와 봇이 함께 쓰는 내부 함수 (본문은 20261129230100의 공개 함수와 같음)
-- p_user_id는 행동하는 사람, p_at은 그 행동의 시각입니다.
-- ===========================================================================

-- 제안 수락(받은 사람 p_user_id). public.accept_match_proposal과 시드 플레이어 봇이 함께 씁니다.
-- 호스트 재승인 없이 바로 입금 대기(참가비가 0원이면 확정)가 되고, '새로 입력' 제안은 이때 매치를 만듭니다.
-- 같은 시간대에 넣어 둔 받은 사람의 다른 '수락 대기' 신청은 자동으로 취소합니다.
-- 입금 기한은 수락 후 24시간과 경기 시작 1시간 전 중 이른 시각입니다. p_at은 수락 시각입니다.
create function private.accept_proposal(
  p_user_id uuid,
  p_proposal_id uuid,
  p_at timestamptz default now()
)
returns table (
  match_id uuid,
  participant_status text,
  payment_due_at timestamptz,
  canceled_application_count integer
)
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := p_user_id;
  v_p public.match_proposals;
  v_card public.match_cards;
  v_match_id uuid;
  v_status text;
  v_due timestamptz;
  v_canceled integer;
begin
  select * into v_p from public.match_proposals mp where mp.id = p_proposal_id for update;
  if v_p.id is null or v_p.receiver_id <> v_uid then
    raise exception '제안을 찾지 못했어요.' using errcode = 'RL005';
  end if;
  if v_p.status = 'EXPIRED' then
    raise exception '응답 기한이 지난 제안이에요.' using errcode = 'RL003';
  end if;
  if v_p.status <> 'PENDING' then
    raise exception '이미 응답한 제안이에요.' using errcode = 'RL004';
  end if;

  if v_p.mode = 'EXISTING_MATCH' then
    select * into v_card from public.match_cards mc where mc.id = v_p.match_id;
    if v_card.id is null or v_card.match_state in ('CANCELED', 'FINISHED', 'CLOSED') then
      raise exception '모집이 끝난 매치라 수락할 수 없어요.' using errcode = 'RL004';
    end if;
    if v_card.active_count >= v_card.capacity then
      raise exception '정원이 다 차서 수락할 수 없어요.' using errcode = 'RL002';
    end if;
    v_match_id := v_p.match_id;
  else
    insert into public.matches (
      host_id, match_type, format, starts_at, ends_at, court_id, court_note,
      fee_per_person, capacity, ntrp_min, ntrp_max, origin
    )
    values (
      v_p.sender_id, v_p.match_type, v_p.format, v_p.starts_at, v_p.ends_at, v_p.court_id,
      v_p.court_note, v_p.fee_per_person, private.capacity_for(v_p.format),
      v_p.ntrp_min, v_p.ntrp_max, 'PROPOSAL'
    )
    returning id into v_match_id;

    insert into public.match_participants (match_id, user_id, status, source)
    values (v_match_id, v_p.sender_id, 'CONFIRMED', 'HOST');
  end if;

  if v_p.fee_per_person = 0 then
    v_status := 'CONFIRMED';
    v_due := null;
  else
    v_status := 'PAYMENT_PENDING';
    v_due := least(p_at + interval '24 hours', v_p.starts_at - interval '1 hour');
  end if;

  insert into public.match_participants (
    match_id, user_id, status, source, payment_due_at, paid_at, status_changed_at
  )
  values (
    v_match_id, v_uid, v_status, 'PROPOSAL', v_due,
    case when v_status = 'CONFIRMED' then p_at end, p_at
  )
  on conflict (match_id, user_id) do update
    set status = excluded.status,
        source = excluded.source,
        payment_due_at = excluded.payment_due_at,
        paid_at = excluded.paid_at,
        status_changed_at = excluded.status_changed_at;

  update public.match_proposals
  set status = 'ACCEPTED', responded_at = p_at, match_id = v_match_id
  where id = v_p.id;

  with canceled as (
    update public.match_participants mp
    set status = 'CANCELED', status_changed_at = p_at
    from public.matches m
    where m.id = mp.match_id
      and mp.user_id = v_uid
      and mp.status = 'PENDING'
      and mp.match_id <> v_match_id
      and m.starts_at < v_p.ends_at
      and m.ends_at > v_p.starts_at
    returning mp.id
  )
  select count(*)::integer into v_canceled from canceled;

  return query select v_match_id, v_status, v_due, v_canceled;
end;
$$;

-- 제안 거절(받은 사람 p_user_id). public.reject_match_proposal과 봇이 함께 씁니다.
create function private.reject_proposal(
  p_user_id uuid,
  p_proposal_id uuid,
  p_at timestamptz default now()
)
returns public.match_proposals
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := p_user_id;
  v_row public.match_proposals;
begin
  select * into v_row from public.match_proposals mp where mp.id = p_proposal_id for update;
  if v_row.id is null or v_row.receiver_id <> v_uid then
    raise exception '제안을 찾지 못했어요.' using errcode = 'RL005';
  end if;
  if v_row.status = 'EXPIRED' then
    raise exception '응답 기한이 지난 제안이에요.' using errcode = 'RL003';
  end if;
  if v_row.status <> 'PENDING' then
    raise exception '이미 응답한 제안이에요.' using errcode = 'RL004';
  end if;

  update public.match_proposals
  set status = 'REJECTED', responded_at = p_at
  where id = v_row.id
  returning * into v_row;
  return v_row;
end;
$$;

-- 입금 체험(참가자 p_user_id): 결제가 끝난 것으로 보고 확정으로 바꿉니다. public.pay_match_fee와 봇이 함께 씁니다.
create function private.pay_fee(
  p_user_id uuid,
  p_match_id uuid,
  p_at timestamptz default now()
)
returns public.match_participants
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := p_user_id;
  v_row public.match_participants;
begin
  select * into v_row
  from public.match_participants mp
  where mp.match_id = p_match_id and mp.user_id = v_uid
  for update;
  if v_row.id is null or v_row.status <> 'PAYMENT_PENDING' then
    if v_row.status = 'EXPIRED' then
      raise exception '입금 기한이 지났어요.' using errcode = 'RL003';
    end if;
    raise exception '입금할 신청이 없어요.' using errcode = 'RL004';
  end if;

  update public.match_participants
  set status = 'CONFIRMED', paid_at = p_at, status_changed_at = p_at
  where id = v_row.id
  returning * into v_row;
  return v_row;
end;
$$;

-- 결과 입력(입력하는 사람 p_user_id). public.submit_match_result와 봇이 함께 씁니다.
-- 규칙은 public.submit_match_result의 설명과 같고, p_at은 입력 시각입니다(확인 기한 = p_at + 48시간).
create function private.submit_result(
  p_user_id uuid,
  p_match_id uuid,
  p_team_a_games integer[],
  p_team_b_games integer[],
  p_is_retired boolean default false,
  p_retired_my_team_won boolean default null,
  p_partner_id uuid default null,
  p_at timestamptz default now()
)
returns public.match_results
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := p_user_id;
  v_match public.matches;
  v_players uuid[];
  v_team_a uuid[];
  v_team_b uuid[];
  v_winner text;
  v_row public.match_results;
begin
  select * into v_match from public.matches m where m.id = p_match_id;
  if v_match.id is null or v_match.status = 'CANCELED' then
    raise exception '매치를 찾지 못했어요.' using errcode = 'RL004';
  end if;
  if v_match.match_type <> 'RANKING' then
    raise exception '결과 입력은 랭킹 매치에서만 해요.' using errcode = 'RL004';
  end if;
  if not exists (
    select 1 from public.match_participants mp
    where mp.match_id = p_match_id and mp.user_id = v_uid and mp.status = 'CONFIRMED'
  ) then
    raise exception '이 경기의 참가자만 결과를 입력할 수 있어요.' using errcode = 'RL005';
  end if;
  if p_at < v_match.ends_at then
    raise exception '경기가 끝난 뒤에 결과를 입력할 수 있어요.' using errcode = 'RL004';
  end if;
  if p_at > v_match.ends_at + interval '3 days' then
    raise exception '경기 후 3일이 지나 결과를 입력할 수 없어요.' using errcode = 'RL003';
  end if;
  if exists (select 1 from public.match_results res where res.match_id = p_match_id) then
    raise exception '이미 결과가 입력됐어요. 결과 확인 화면에서 확인해 주세요.'
      using errcode = 'RL008';
  end if;

  select array_agg(mp.user_id order by mp.user_id) into v_players
  from public.match_participants mp
  where mp.match_id = p_match_id and mp.status = 'CONFIRMED';

  if v_match.format in ('DOUBLES', 'MIXED_DOUBLES') then
    if coalesce(cardinality(v_players), 0) <> 4 then
      raise exception '참가자 4명이 모두 확정된 경기만 결과를 입력할 수 있어요.'
        using errcode = 'RL004';
    end if;
    if p_partner_id is null or p_partner_id = v_uid or not (p_partner_id = any (v_players)) then
      raise exception '같은 팀이었던 플레이어를 골라 주세요.' using errcode = 'RL006';
    end if;
    v_team_a := array[v_uid, p_partner_id];
  else
    if coalesce(cardinality(v_players), 0) <> 2 then
      raise exception '참가자 2명이 모두 확정된 경기만 결과를 입력할 수 있어요.'
        using errcode = 'RL004';
    end if;
    v_team_a := array[v_uid];
  end if;
  select array_agg(x order by x) into v_team_b
  from unnest(v_players) as t(x)
  where not (x = any (v_team_a));

  v_winner := private.winner_from_games(
    p_team_a_games, p_team_b_games, coalesce(p_is_retired, false)
  );
  if coalesce(p_is_retired, false) then
    if p_retired_my_team_won is null then
      raise exception '기권·중단 경기는 이긴 팀을 골라 주세요.' using errcode = 'RL006';
    end if;
    v_winner := case when p_retired_my_team_won then 'A' else 'B' end;
  end if;

  begin
    insert into public.match_results (
      match_id, submitted_by, team_a, team_b, team_a_games, team_b_games,
      winner_team, is_retired, submitted_at, confirm_by
    )
    values (
      p_match_id, v_uid, v_team_a, v_team_b, p_team_a_games, p_team_b_games,
      v_winner, coalesce(p_is_retired, false), p_at, p_at + interval '48 hours'
    )
    returning * into v_row;
  exception when unique_violation then
    raise exception '이미 결과가 입력됐어요. 결과 확인 화면에서 확인해 주세요.'
      using errcode = 'RL008';
  end;
  return v_row;
end;
$$;

-- 결과 확인(상대 팀 p_user_id). 확정되고 포인트가 반영됩니다. public.confirm_match_result와 봇이 함께 씁니다.
create function private.confirm_result(
  p_user_id uuid,
  p_result_id uuid,
  p_at timestamptz default now()
)
returns public.match_results
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := p_user_id;
  v_row public.match_results;
begin
  select * into v_row from public.match_results res where res.id = p_result_id for update;
  if v_row.id is null or not (v_uid = any (v_row.team_b)) then
    raise exception '상대 팀만 결과를 확인할 수 있어요.' using errcode = 'RL005';
  end if;
  if v_row.status = 'CONFIRMED' then
    return v_row;
  end if;
  if v_row.status <> 'PENDING_CONFIRMATION' then
    raise exception '이의를 제기한 결과는 확인할 수 없어요.' using errcode = 'RL004';
  end if;

  update public.match_results
  set status = 'CONFIRMED', confirmed_at = p_at, confirmed_by = v_uid
  where id = v_row.id
  returning * into v_row;
  perform private.record_result_points(v_row.id, p_at);
  return v_row;
end;
$$;

-- 이의 제기(상대 팀 p_user_id). 규칙은 public.dispute_match_result의 설명과 같습니다. 봇도 씁니다.
create function private.dispute_result(
  p_user_id uuid,
  p_result_id uuid,
  p_reason text,
  p_not_played_reason text default null,
  p_detail text default null,
  p_team_a_games integer[] default null,
  p_team_b_games integer[] default null,
  p_at timestamptz default now()
)
returns public.match_result_disputes
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := p_user_id;
  v_res public.match_results;
  v_row public.match_result_disputes;
  v_detail text := nullif(btrim(p_detail), '');
  v_a integer[];
  v_b integer[];
  v_winner text;
begin
  select * into v_res from public.match_results res where res.id = p_result_id for update;
  if v_res.id is null or not (v_uid = any (v_res.team_b)) then
    raise exception '상대 팀만 이의를 제기할 수 있어요.' using errcode = 'RL005';
  end if;
  if v_res.status = 'CONFIRMED' then
    raise exception '이미 확정된 결과예요.' using errcode = 'RL003';
  end if;
  if v_res.status <> 'PENDING_CONFIRMATION' then
    raise exception '이미 이의를 제기한 결과예요.' using errcode = 'RL007';
  end if;
  if char_length(v_detail) > 200 then
    raise exception '자세한 내용은 200자까지 쓸 수 있어요.' using errcode = 'RL006';
  end if;

  if p_reason = 'SCORE_MISMATCH' then
    if p_team_a_games is null or p_team_b_games is null then
      raise exception '실제 스코어를 입력해 주세요.' using errcode = 'RL006';
    end if;
    v_a := p_team_a_games;
    v_b := p_team_b_games;
    v_winner := coalesce(
      private.winner_from_games(v_a, v_b, v_res.is_retired), v_res.winner_team
    );
    if v_a = v_res.team_a_games and v_b = v_res.team_b_games then
      raise exception '입력된 스코어와 같아요. 실제 스코어로 고쳐 주세요.' using errcode = 'RL006';
    end if;
  elsif p_reason = 'WINNER_REVERSED' then
    v_a := coalesce(p_team_a_games, v_res.team_b_games);
    v_b := coalesce(p_team_b_games, v_res.team_a_games);
    v_winner := case when v_res.winner_team = 'A' then 'B' else 'A' end;
    if not v_res.is_retired
      and private.winner_from_games(v_a, v_b, false) is distinct from v_winner then
      raise exception '고친 스코어의 승패가 입력된 결과와 반대가 아니에요.' using errcode = 'RL006';
    end if;
  elsif p_reason = 'NOT_PLAYED' then
    if p_not_played_reason not in ('OPPONENT_NO_SHOW', 'MATCH_CANCELED')
      or p_not_played_reason is null then
      raise exception '어떤 상황이었는지 골라 주세요.' using errcode = 'RL006';
    end if;
    if v_detail is null then
      raise exception '자세한 내용을 적어 주세요.' using errcode = 'RL006';
    end if;
  elsif p_reason = 'OTHER' then
    if v_detail is null then
      raise exception '자세한 내용을 적어 주세요.' using errcode = 'RL006';
    end if;
  else
    raise exception '어떤 부분이 다른지 골라 주세요.' using errcode = 'RL006';
  end if;

  insert into public.match_result_disputes (
    result_id, raised_by, respondent_id, reason, not_played_reason, detail,
    proposed_team_a_games, proposed_team_b_games, proposed_winner_team, status, respond_by,
    created_at
  )
  values (
    v_res.id, v_uid, v_res.submitted_by, p_reason,
    case when p_reason = 'NOT_PLAYED' then p_not_played_reason end,
    v_detail, v_a, v_b, v_winner,
    case when p_reason in ('SCORE_MISMATCH', 'WINNER_REVERSED')
      then 'AWAITING_SUBMITTER' else 'ADMIN_REVIEW' end,
    case when p_reason in ('SCORE_MISMATCH', 'WINNER_REVERSED')
      then p_at + interval '48 hours' end,
    p_at
  )
  returning * into v_row;

  update public.match_results
  set status = case when v_row.status = 'AWAITING_SUBMITTER' then 'DISPUTED' else 'ADMIN_REVIEW' end
  where id = v_res.id;
  return v_row;
end;
$$;

-- 결과 수정 요청에 응답(결과를 입력한 사람 p_user_id). public.respond_to_result_correction과 봇이 함께 씁니다.
create function private.respond_correction(
  p_user_id uuid,
  p_dispute_id uuid,
  p_agree boolean,
  p_at timestamptz default now()
)
returns public.match_results
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := p_user_id;
  v_d public.match_result_disputes;
  v_res public.match_results;
begin
  select * into v_d from public.match_result_disputes d where d.id = p_dispute_id for update;
  if v_d.id is null or v_d.respondent_id <> v_uid then
    raise exception '수정 요청을 찾지 못했어요.' using errcode = 'RL005';
  end if;
  if v_d.status = 'ADMIN_REVIEW' and v_d.respond_by is not null and v_d.responded_at is null then
    raise exception '응답 기한이 지나 운영진이 확인하고 있어요.' using errcode = 'RL003';
  end if;
  if v_d.status <> 'AWAITING_SUBMITTER' then
    raise exception '이미 응답한 수정 요청이에요.' using errcode = 'RL004';
  end if;

  if p_agree then
    update public.match_result_disputes
    set status = 'ACCEPTED', responded_at = p_at
    where id = v_d.id;
    update public.match_results
    set team_a_games = v_d.proposed_team_a_games,
        team_b_games = v_d.proposed_team_b_games,
        winner_team = v_d.proposed_winner_team,
        status = 'CONFIRMED',
        confirmed_at = p_at,
        confirmed_by = v_uid
    where id = v_d.result_id
    returning * into v_res;
    perform private.record_result_points(v_res.id, p_at);
  else
    update public.match_result_disputes
    set status = 'ADMIN_REVIEW', responded_at = p_at
    where id = v_d.id;
    update public.match_results
    set status = 'ADMIN_REVIEW'
    where id = v_d.result_id
    returning * into v_res;
  end if;
  return v_res;
end;
$$;

-- ===========================================================================
-- 화면용 공개 함수: 로그인한 사용자와 지금 시각으로 위의 내부 함수를 부릅니다.
-- ===========================================================================

create or replace function public.accept_match_proposal(p_proposal_id uuid)
returns table (
  match_id uuid,
  participant_status text,
  payment_due_at timestamptz,
  canceled_application_count integer
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.settle_due_items();
  return query select * from private.accept_proposal(private.current_user_id(), p_proposal_id, now());
end;
$$;

create or replace function public.reject_match_proposal(p_proposal_id uuid)
returns public.match_proposals
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.settle_due_items();
  return private.reject_proposal(private.current_user_id(), p_proposal_id, now());
end;
$$;

create or replace function public.pay_match_fee(p_match_id uuid)
returns public.match_participants
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.settle_due_items();
  return private.pay_fee(private.current_user_id(), p_match_id, now());
end;
$$;

create or replace function public.submit_match_result(
  p_match_id uuid,
  p_team_a_games integer[],
  p_team_b_games integer[],
  p_is_retired boolean default false,
  p_retired_my_team_won boolean default null,
  p_partner_id uuid default null
)
returns public.match_results
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.settle_due_items();
  return private.submit_result(private.current_user_id(), p_match_id, p_team_a_games, p_team_b_games, p_is_retired, p_retired_my_team_won, p_partner_id, now());
end;
$$;

create or replace function public.confirm_match_result(p_result_id uuid)
returns public.match_results
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.settle_due_items();
  return private.confirm_result(private.current_user_id(), p_result_id, now());
end;
$$;

create or replace function public.dispute_match_result(
  p_result_id uuid,
  p_reason text,
  p_not_played_reason text default null,
  p_detail text default null,
  p_team_a_games integer[] default null,
  p_team_b_games integer[] default null
)
returns public.match_result_disputes
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.settle_due_items();
  return private.dispute_result(private.current_user_id(), p_result_id, p_reason, p_not_played_reason, p_detail, p_team_a_games, p_team_b_games, now());
end;
$$;

create or replace function public.respond_to_result_correction(p_dispute_id uuid, p_agree boolean)
returns public.match_results
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.settle_due_items();
  return private.respond_correction(private.current_user_id(), p_dispute_id, p_agree, now());
end;
$$;

-- ===========================================================================
-- 시드 플레이어 봇의 도우미
-- ===========================================================================

-- 시드 플레이어인지: id가 5eed0000-로 시작하고 이메일이 @seed.rallit.invalid인 계정만입니다.
create function private.is_seed(p_user_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_user_id::text like '5eed0000-%'
    and exists (
      select 1 from auth.users u
      where u.id = p_user_id and u.email like '%@seed.rallit.invalid'
    );
$$;

-- 그 사람이 [p_from, p_to)와 겹치는 확정·입금 대기 경기가 있는지
create function private.has_match_between(p_user_id uuid, p_from timestamptz, p_to timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.match_participants mp
    join public.matches m on m.id = mp.match_id
    where mp.user_id = p_user_id
      and mp.status in ('CONFIRMED', 'PAYMENT_PENDING')
      and m.status = 'OPEN'
      and m.starts_at < p_to
      and m.ends_at > p_from
  );
$$;

-- 체험용 활동 데이터가 만든 행인지. 체험용 데이터는 만든 시각보다 앞선 시각으로 넣으므로,
-- 그 사용자의 체험용 데이터를 만든 시각 이전에 일어난 일은 봇이 반응하지 않습니다.
create function private.made_by_demo(p_user_id uuid, p_event_at timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.demo_activity_runs d
    where d.user_id = p_user_id and d.created_at >= p_event_at
  );
$$;

-- 봇이 반응할 시각: p_from에서 p_min~p_max 뒤(키로 정해지는 결정적 난수)입니다.
-- 밤(서울 23시~8시)이면 다음 아침 8시대로 미루고, 기한(p_deadline)이 있으면 기한 5분 전보다 늦지 않게 합니다.
create function private.bot_time(
  p_key text,
  p_from timestamptz,
  p_min interval,
  p_max interval,
  p_deadline timestamptz default null
)
returns timestamptz
language plpgsql
stable
set search_path = ''
as $$
declare
  v_at timestamptz := p_from + p_min + (p_max - p_min) * private.seed_rand(p_key);
  v_local timestamp := v_at at time zone 'Asia/Seoul';
  v_morning interval := make_interval(mins => floor(private.seed_rand(p_key || ':morning') * 50)::integer);
begin
  if extract(hour from v_local) >= 23 then
    v_at := ((v_local::date + 1) + time '08:00') at time zone 'Asia/Seoul' + v_morning;
  elsif extract(hour from v_local) < 8 then
    v_at := (v_local::date + time '08:00') at time zone 'Asia/Seoul' + v_morning;
  end if;
  if p_deadline is not null then
    v_at := least(v_at, p_deadline - interval '5 minutes');
  end if;
  return greatest(v_at, p_from);
end;
$$;

-- 그럴듯한 세트 스코어. 80%는 1세트, 20%는 2세트이고, 7:6 8%, 7:5 14%, 나머지는 6:0~6:4입니다.
-- p_a_won이면 A팀이 이긴 스코어를 돌려줍니다.
create function private.seed_score(p_key text, p_a_won boolean)
returns table (a_games integer[], b_games integer[])
language plpgsql
stable
set search_path = ''
as $$
declare
  v_sets integer := case when private.seed_rand(p_key || ':sets') < 0.8 then 1 else 2 end;
  v_roll double precision;
  v_win integer;
  v_lose integer;
  v_w integer[] := '{}';
  v_l integer[] := '{}';
  i integer;
begin
  for i in 1..v_sets loop
    v_roll := private.seed_rand(p_key || ':set:' || i);
    if v_roll < 0.08 then
      v_win := 7; v_lose := 6;
    elsif v_roll < 0.22 then
      v_win := 7; v_lose := 5;
    else
      v_win := 6;
      v_lose := floor(private.seed_rand(p_key || ':set:' || i || ':lose') * 5)::integer;
    end if;
    v_w := v_w || v_win;
    v_l := v_l || v_lose;
  end loop;
  if p_a_won then
    a_games := v_w; b_games := v_l;
  else
    a_games := v_l; b_games := v_w;
  end if;
  return next;
end;
$$;

-- 수정 요청에 쓸 '조금 다른' 스코어: 마지막 세트의 진 쪽 게임 수만 1~2 바꿉니다(이긴 쪽은 그대로).
create function private.nearby_score(p_a integer[], p_b integer[])
returns table (a_games integer[], b_games integer[])
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_n integer := cardinality(p_a);
  v_a integer[] := p_a;
  v_b integer[] := p_b;
  v_win integer := greatest(p_a[cardinality(p_a)], p_b[cardinality(p_a)]);
  v_lose integer := least(p_a[cardinality(p_a)], p_b[cardinality(p_a)]);
  v_new integer;
begin
  v_new := case
    when v_win = 7 and v_lose = 6 then 5
    when v_win = 7 then 6
    when v_lose >= 4 then v_lose - 1
    else v_lose + 1
  end;
  if v_new >= v_win then
    v_new := greatest(v_win - 2, 0);
  end if;
  if v_a[v_n] >= v_b[v_n] then
    v_b[v_n] := v_new;
  else
    v_a[v_n] := v_new;
  end if;
  a_games := v_a;
  b_games := v_b;
  return next;
end;
$$;

-- ===========================================================================
-- 호스트의 신청 수락·거절 (화면용 공개 함수는 아직 없고 봇이 씁니다)
-- 수락하면 입금 대기(입금 기한 = 수락 후 24시간과 경기 시작 1시간 전 중 이른 시각, 참가비 0원이면 확정),
-- 정원이 찼거나 모집이 끝났거나 입금 기한을 잡을 수 없으면 거절합니다.
-- ===========================================================================
create function private.respond_application(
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
  v_due timestamptz;
begin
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

  v_due := least(p_at + interval '24 hours', v_card.starts_at - interval '1 hour');
  if v_accept and (
    v_card.match_state <> 'RECRUITING'
    or v_card.active_count >= v_card.capacity
    or (v_card.fee_per_person > 0 and v_due <= p_at)
  ) then
    v_accept := false;
  end if;

  update public.match_participants
  set status = case
        when not v_accept then 'REJECTED'
        when v_card.fee_per_person = 0 then 'CONFIRMED'
        else 'PAYMENT_PENDING'
      end,
      payment_due_at = case
        when v_accept and v_card.fee_per_person > 0 then v_due
      end,
      paid_at = case when v_accept and v_card.fee_per_person = 0 then p_at end,
      status_changed_at = p_at
  where id = v_row.id
  returning * into v_row;
  return v_row;
end;
$$;

-- ===========================================================================
-- 봇: 시드 플레이어가 결과를 먼저 입력합니다(실제 사용자가 경기 후 2시간 안에 입력하지 않았을 때).
-- 단식은 시드 상대가, 복식은 시드 플레이어가 둘 이상일 때 두 시드가 한 팀으로 입력합니다.
-- 이긴 팀은 NTRP 차이를 반영한 확률(15~85%)로 정합니다.
-- ===========================================================================
create function private.bot_submit_result(p_match_id uuid, p_at timestamptz)
returns boolean
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_match public.matches;
  v_seeds uuid[];
  v_partner uuid;
  v_team_a uuid[];
  v_a numeric;
  v_b numeric;
  v_p double precision;
  v_score record;
begin
  select * into v_match from public.matches m where m.id = p_match_id;
  select array_agg(mp.user_id order by mp.user_id) into v_seeds
  from public.match_participants mp
  where mp.match_id = p_match_id and mp.status = 'CONFIRMED' and private.is_seed(mp.user_id);
  if coalesce(cardinality(v_seeds), 0) = 0 then
    return false;
  end if;

  if v_match.format in ('DOUBLES', 'MIXED_DOUBLES') then
    if cardinality(v_seeds) < 2 then
      return false;
    end if;
    v_partner := v_seeds[2];
    v_team_a := array[v_seeds[1], v_partner];
  else
    v_team_a := array[v_seeds[1]];
  end if;

  select avg(coalesce(pp.ntrp_value, 3.0)) into v_a
  from public.player_profiles pp where pp.user_id = any (v_team_a);
  select avg(coalesce(pp.ntrp_value, 3.0)) into v_b
  from public.match_participants mp
  join public.player_profiles pp on pp.user_id = mp.user_id
  where mp.match_id = p_match_id and mp.status = 'CONFIRMED' and not (mp.user_id = any (v_team_a));
  v_p := greatest(0.15, least(0.85, 0.5 + (v_a - v_b) * 0.5));

  select * into v_score
  from private.seed_score(
    'bot:submit:' || p_match_id,
    private.seed_rand('bot:submit:' || p_match_id || ':win') < v_p
  );
  perform private.submit_result(
    v_seeds[1], p_match_id, v_score.a_games, v_score.b_games, false, null, v_partner, p_at
  );
  return true;
end;
$$;

-- ===========================================================================
-- 봇: 시드 플레이어가 실제 사용자에게 먼저 경기를 제안합니다(하루 1건 이하).
-- 일시는 내일~7일 뒤 중 사용자의 선호 시간대(없으면 아무 때나), 코트는 사용자의 활동 지역,
-- 경기 방식은 사용자의 선호 경기 방식 중 하나, 랭킹 매치 50%, 메시지는 추천 문구 중 하나입니다.
-- 보내는 사람은 NTRP 차이 0.5 이하이고 그 시간에 다른 경기가 없는 시드 플레이어 중
-- 활동 지역·선호 시간대가 겹치는 사람을 먼저 고릅니다. 맞는 사람이 없으면 보내지 않습니다(null).
-- ===========================================================================
create function private.bot_send_offer(p_user_id uuid, p_send_at timestamptz)
returns uuid
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_me public.player_profiles;
  v_today date := (p_send_at at time zone 'Asia/Seoul')::date;
  v_key text := 'bot:offer:' || p_user_id || ':' || (p_send_at at time zone 'Asia/Seoul')::date;
  v_slots text[];
  v_options text[];
  v_offset integer;
  v_day date;
  v_slot text;
  v_hours integer[];
  v_hour integer;
  v_start timestamptz;
  v_format text;
  v_type text;
  v_sender public.player_profiles;
  v_court uuid;
  v_messages text[];
  v_id uuid;
  i integer;
begin
  select * into v_me from public.player_profiles pp where pp.user_id = p_user_id;
  v_slots := case
    when cardinality(v_me.preferred_time_slots) > 0 then v_me.preferred_time_slots
    else array['WEEKDAY_DAY', 'WEEKDAY_EVENING', 'WEEKEND_MORNING', 'WEEKEND_AFTERNOON']
  end;

  -- 내일부터 7일 중 키로 정한 날부터 보며, 선호 시간대가 있는 첫날을 고릅니다.
  v_offset := floor(private.seed_rand(v_key || ':day') * 7)::integer;
  for i in 0..6 loop
    v_day := v_today + 1 + ((v_offset + i) % 7);
    select array_agg(s order by s) into v_options
    from unnest(v_slots) as t(s)
    where case
      when extract(isodow from v_day) >= 6 then s in ('WEEKEND_MORNING', 'WEEKEND_AFTERNOON')
      else s in ('WEEKDAY_DAY', 'WEEKDAY_EVENING')
    end;
    exit when coalesce(cardinality(v_options), 0) > 0;
  end loop;
  if coalesce(cardinality(v_options), 0) = 0 then
    return null;
  end if;
  v_slot := v_options[1 + floor(private.seed_rand(v_key || ':slot') * cardinality(v_options))::integer];
  v_hours := case v_slot
    when 'WEEKDAY_DAY' then array[10, 13, 15]
    when 'WEEKDAY_EVENING' then array[19, 20]
    when 'WEEKEND_MORNING' then array[7, 9, 10]
    else array[13, 15]
  end;
  v_hour := v_hours[1 + floor(private.seed_rand(v_key || ':hour') * cardinality(v_hours))::integer];
  v_start := (v_day + make_time(v_hour, 0, 0)) at time zone 'Asia/Seoul';

  v_format := case
    when cardinality(v_me.preferred_formats) > 0 then
      v_me.preferred_formats[
        1 + floor(private.seed_rand(v_key || ':format') * cardinality(v_me.preferred_formats))::integer
      ]
    else 'SINGLES'
  end;
  v_type := case
    when v_format = 'RALLY' then 'RALLY'
    when private.seed_rand(v_key || ':ranking') < 0.5 then 'RANKING'
    else 'GENERAL'
  end;

  select pp.* into v_sender
  from public.player_profiles pp
  where private.is_seed(pp.user_id)
    and pp.onboarding_completed
    and abs(coalesce(pp.ntrp_value, 3.0) - coalesce(v_me.ntrp_value, 3.0)) <= 0.5
    and not private.has_match_between(pp.user_id, v_start, v_start + interval '2 hours')
    and not exists (
      select 1 from public.match_proposals mp
      where mp.sender_id = pp.user_id and mp.receiver_id = p_user_id and mp.status = 'PENDING'
    )
  order by
    (pp.activity_districts && v_me.activity_districts)::integer
      + (pp.preferred_time_slots && v_me.preferred_time_slots)::integer desc,
    md5(v_key || pp.user_id)
  limit 1;
  if v_sender.user_id is null then
    return null;
  end if;

  select c.id into v_court from public.courts c
  where c.district = any (v_me.activity_districts)
  order by md5(v_key || c.id) limit 1;
  if v_court is null then
    select c.id into v_court from public.courts c
    where c.district = any (v_sender.activity_districts)
    order by md5(v_key || c.id) limit 1;
  end if;
  if v_court is null then
    select c.id into v_court from public.courts c order by md5(v_key || c.id) limit 1;
  end if;

  -- 경기 제안 시트의 추천 문구(src/features/proposal/form.ts)와 같습니다.
  v_messages := case
    when v_type = 'RANKING' then
      array['랭킹전 한 판 어때요?', '실력이 비슷해서 제안해요', '시간 맞으면 같이 쳐요', '캔볼 포함입니다']
    else
      array['가볍게 한 게임 해요', '실력이 비슷해서 제안해요', '시간 맞으면 같이 쳐요', '캔볼 포함입니다']
  end;

  insert into public.match_proposals (
    sender_id, receiver_id, mode, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, ntrp_min, ntrp_max, message, respond_by, created_at
  )
  values (
    v_sender.user_id, p_user_id, 'NEW_MATCH', v_type, v_format, v_start,
    v_start + interval '2 hours', v_court,
    (8 + floor(private.seed_rand(v_key || ':fee') * 7)::integer) * 1000,
    least(v_sender.ntrp_value, v_me.ntrp_value), greatest(v_sender.ntrp_value, v_me.ntrp_value),
    v_messages[1 + floor(private.seed_rand(v_key || ':message') * cardinality(v_messages))::integer],
    least(p_send_at + interval '24 hours', v_start - interval '1 hour'), p_send_at
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- ===========================================================================
-- 봇 본체: 5분마다 pg_cron이 부릅니다. p_now는 '지금'이고(시험할 때만 바꿉니다),
-- p_limit은 종류마다 한 번에 처리하는 최대 건수입니다.
-- 반응 시각은 대상 행 id로 정해지므로 몇 번을 실행해도 같은 결정이 같은 시각에 나옵니다.
-- 봇은 시드 플레이어로만 행동하고, 실제 사용자가 먼저 시작한 흐름(보낸 제안, 신청, 함께 친 경기)과
-- '경기 제안 받기'를 켠 사용자에게 보내는 제안에만 반응합니다. 처리한 건수를 돌려줍니다.
-- ===========================================================================
create function private.run_mock_bot(p_now timestamptz default now(), p_limit integer default 20)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  r record;
  v_today date := (p_now at time zone 'Asia/Seoul')::date;
  v_score record;
  v_accept boolean;
  n_proposal_accepted integer := 0;
  n_proposal_rejected integer := 0;
  n_paid integer := 0;
  n_application_accepted integer := 0;
  n_application_rejected integer := 0;
  n_result_confirmed integer := 0;
  n_result_disputed integer := 0;
  n_result_submitted integer := 0;
  n_correction_agreed integer := 0;
  n_correction_disagreed integer := 0;
  n_offer_sent integer := 0;
  n_failed integer := 0;
begin
  perform private.settle_due_items();

  -- 1. 실제 사용자가 시드 플레이어에게 보낸 제안: 보낸 뒤 5분~3시간(기한 전)에 수락 또는 거절.
  --    수락 확률은 NTRP 차이 0.5 이하 80%, 그보다 크면 50%. 그 시간에 다른 경기가 있으면 거절합니다.
  for r in
    select x.* from (
      select p.id, p.receiver_id, p.starts_at, p.ends_at,
        abs(coalesce(s.ntrp_value, 3.0) - coalesce(rv.ntrp_value, 3.0)) as ntrp_diff,
        private.bot_time('bot:proposal:' || p.id, p.created_at, interval '5 minutes',
          interval '3 hours', p.respond_by) as act_at
      from public.match_proposals p
      join public.player_profiles s on s.user_id = p.sender_id
      join public.player_profiles rv on rv.user_id = p.receiver_id
      where p.status = 'PENDING'
        and p.respond_by > p_now
        and private.is_seed(p.receiver_id)
        and not private.is_seed(p.sender_id)
        and not private.made_by_demo(p.sender_id, p.created_at)
    ) x
    where x.act_at <= p_now
    order by x.act_at
    limit p_limit
  loop
    v_accept := private.seed_rand('bot:proposal:' || r.id || ':accept')
      < case when r.ntrp_diff <= 0.5 then 0.8 else 0.5 end
      and not private.has_match_between(r.receiver_id, r.starts_at, r.ends_at);
    begin
      if v_accept then
        perform private.accept_proposal(r.receiver_id, r.id, r.act_at);
        n_proposal_accepted := n_proposal_accepted + 1;
      else
        perform private.reject_proposal(r.receiver_id, r.id, r.act_at);
        n_proposal_rejected := n_proposal_rejected + 1;
      end if;
    exception when others then
      -- 정원이 찼거나 모집이 끝나 수락할 수 없으면 거절합니다.
      begin
        perform private.reject_proposal(r.receiver_id, r.id, r.act_at);
        n_proposal_rejected := n_proposal_rejected + 1;
      exception when others then
        n_failed := n_failed + 1;
      end;
    end;
  end loop;

  -- 2. 시드 플레이어의 입금(실제 사용자와 함께하는 매치): 입금 대기가 된 뒤 10분~2시간(입금 기한 전).
  for r in
    select x.* from (
      select mp.match_id, mp.user_id,
        private.bot_time(
          'bot:pay:' || mp.id || ':' || extract(epoch from mp.status_changed_at),
          mp.status_changed_at, interval '10 minutes', interval '2 hours', mp.payment_due_at
        ) as act_at
      from public.match_participants mp
      where mp.status = 'PAYMENT_PENDING'
        and mp.payment_due_at > p_now
        and private.is_seed(mp.user_id)
        and exists (
          select 1 from public.match_participants o
          where o.match_id = mp.match_id
            and o.status in ('PENDING', 'PAYMENT_PENDING', 'CONFIRMED')
            and not private.is_seed(o.user_id)
        )
    ) x
    where x.act_at <= p_now
    order by x.act_at
    limit p_limit
  loop
    begin
      perform private.pay_fee(r.user_id, r.match_id, r.act_at);
      n_paid := n_paid + 1;
    exception when others then
      n_failed := n_failed + 1;
    end;
  end loop;

  -- 3. 실제 사용자가 시드 호스트 매치에 낸 신청: 신청 뒤 10분~3시간(경기 시작 1시간 전까지)에
  --    수락 75%, 거절 25%. 정원이 찼으면 거절합니다.
  for r in
    select x.* from (
      select mp.match_id, mp.user_id, m.host_id,
        'bot:apply:' || mp.id || ':' || extract(epoch from mp.status_changed_at) as decision_key,
        private.bot_time(
          'bot:apply:' || mp.id || ':' || extract(epoch from mp.status_changed_at),
          mp.status_changed_at, interval '10 minutes', interval '3 hours',
          m.starts_at - interval '1 hour'
        ) as act_at
      from public.match_participants mp
      join public.matches m on m.id = mp.match_id
      where mp.status = 'PENDING'
        and mp.source = 'APPLICATION'
        and m.status = 'OPEN'
        and m.starts_at - interval '1 hour' > p_now
        and private.is_seed(m.host_id)
        and not private.is_seed(mp.user_id)
        and not private.made_by_demo(mp.user_id, mp.status_changed_at)
    ) x
    where x.act_at <= p_now
    order by x.act_at
    limit p_limit
  loop
    begin
      if (
        private.respond_application(
          r.host_id, r.match_id, r.user_id,
          private.seed_rand(r.decision_key || ':accept') < 0.75, r.act_at
        )
      ).status = 'REJECTED' then
        n_application_rejected := n_application_rejected + 1;
      else
        n_application_accepted := n_application_accepted + 1;
      end if;
    exception when others then
      n_failed := n_failed + 1;
    end;
  end loop;

  -- 4. 실제 사용자가 입력한 결과: 입력 뒤 10분~6시간(확인 기한 전)에 상대 팀 시드 한 명이
  --    확인 90%, 조금 다른 스코어로 수정 요청 10%.
  for r in
    select x.* from (
      select res.id, res.team_a_games, res.team_b_games,
        (select t.u from unnest(res.team_b) as t(u) where private.is_seed(t.u) order by t.u limit 1)
          as seed_id,
        private.bot_time('bot:confirm:' || res.id, res.submitted_at, interval '10 minutes',
          interval '6 hours', res.confirm_by) as act_at
      from public.match_results res
      where res.status = 'PENDING_CONFIRMATION'
        and res.confirm_by > p_now
        and not private.is_seed(res.submitted_by)
        and exists (select 1 from unnest(res.team_b) as t(u) where private.is_seed(t.u))
        and not private.made_by_demo(res.submitted_by, res.submitted_at)
    ) x
    where x.act_at <= p_now
    order by x.act_at
    limit p_limit
  loop
    begin
      if private.seed_rand('bot:confirm:' || r.id || ':agree') < 0.9 then
        perform private.confirm_result(r.seed_id, r.id, r.act_at);
        n_result_confirmed := n_result_confirmed + 1;
      else
        select * into v_score from private.nearby_score(r.team_a_games, r.team_b_games);
        perform private.dispute_result(
          r.seed_id, r.id, 'SCORE_MISMATCH', null, '마지막 세트 스코어가 조금 달라요',
          v_score.a_games, v_score.b_games, r.act_at
        );
        n_result_disputed := n_result_disputed + 1;
      end if;
    exception when others then
      begin
        perform private.confirm_result(r.seed_id, r.id, r.act_at);
        n_result_confirmed := n_result_confirmed + 1;
      exception when others then
        n_failed := n_failed + 1;
      end;
    end;
  end loop;

  -- 5. 실제 사용자와 시드 플레이어가 함께 친 랭킹 매치에 경기 후 2시간이 지나도 결과가 없으면
  --    2~3시간 사이(입력 기한 3일 안)에 60% 확률로 시드 플레이어가 결과를 입력합니다.
  for r in
    select x.* from (
      select m.id,
        private.bot_time('bot:submit:' || m.id, m.ends_at + interval '2 hours', interval '0 minutes',
          interval '1 hour', m.ends_at + interval '3 days') as act_at
      from public.matches m
      where m.match_type = 'RANKING'
        and m.status = 'OPEN'
        and m.ends_at + interval '2 hours' <= p_now
        and m.ends_at + interval '3 days' > p_now
        and not exists (select 1 from public.match_results res where res.match_id = m.id)
        and (
          select count(*) from public.match_participants c
          where c.match_id = m.id and c.status = 'CONFIRMED'
        ) = private.capacity_for(m.format)
        and exists (
          select 1 from public.match_participants c
          where c.match_id = m.id and c.status = 'CONFIRMED' and private.is_seed(c.user_id)
        )
        and exists (
          select 1 from public.match_participants c
          where c.match_id = m.id and c.status = 'CONFIRMED' and not private.is_seed(c.user_id)
        )
        and not exists (
          select 1 from public.match_participants c
          where c.match_id = m.id and c.status = 'CONFIRMED'
            and private.made_by_demo(c.user_id, m.ends_at)
        )
        and private.seed_rand('bot:submit:' || m.id || ':go') < 0.6
    ) x
    where x.act_at <= p_now
    order by x.act_at
    limit p_limit
  loop
    begin
      if private.bot_submit_result(r.id, r.act_at) then
        n_result_submitted := n_result_submitted + 1;
      end if;
    exception when others then
      n_failed := n_failed + 1;
    end;
  end loop;

  -- 6. 실제 사용자가 시드 플레이어의 결과에 수정을 요청: 요청 뒤 10분~6시간(응답 기한 전)에
  --    입력한 시드가 동의 70%, 동의하지 않음 30%(운영진 확인).
  for r in
    select x.* from (
      select d.id, d.respondent_id,
        private.bot_time('bot:correction:' || d.id, d.created_at, interval '10 minutes',
          interval '6 hours', d.respond_by) as act_at
      from public.match_result_disputes d
      where d.status = 'AWAITING_SUBMITTER'
        and d.respond_by > p_now
        and private.is_seed(d.respondent_id)
        and not private.is_seed(d.raised_by)
        and not private.made_by_demo(d.raised_by, d.created_at)
    ) x
    where x.act_at <= p_now
    order by x.act_at
    limit p_limit
  loop
    begin
      v_accept := private.seed_rand('bot:correction:' || r.id || ':agree') < 0.7;
      perform private.respond_correction(r.respondent_id, r.id, v_accept, r.act_at);
      if v_accept then
        n_correction_agreed := n_correction_agreed + 1;
      else
        n_correction_disagreed := n_correction_disagreed + 1;
      end if;
    exception when others then
      n_failed := n_failed + 1;
    end;
  end loop;

  -- 7. 시드 플레이어가 먼저 보내는 제안: 온보딩을 마치고 '경기 제안 받기'를 켠 실제 사용자에게
  --    하루 한 번, 그날 9~22시 중 키로 정한 시각에 보냅니다. 시드 플레이어가 보낸 응답 대기 제안이
  --    있거나 그날 이미 보냈으면 보내지 않습니다.
  for r in
    select x.* from (
      select pp.user_id,
        ((v_today + time '09:00') at time zone 'Asia/Seoul')
          + private.seed_rand('bot:offer:' || pp.user_id || ':' || v_today) * interval '13 hours'
          as act_at
      from public.player_profiles pp
      join auth.users u on u.id = pp.user_id
      where pp.onboarding_completed
        and pp.accepts_proposals
        and not private.is_seed(pp.user_id)
        and u.email not like '%@seed.rallit.invalid'
        and not exists (
          select 1 from public.match_proposals mp
          where mp.receiver_id = pp.user_id and mp.status = 'PENDING' and private.is_seed(mp.sender_id)
        )
        and not exists (
          select 1 from public.match_proposals mp
          where mp.receiver_id = pp.user_id
            and private.is_seed(mp.sender_id)
            and (mp.created_at at time zone 'Asia/Seoul')::date = v_today
        )
    ) x
    where x.act_at <= p_now
    order by x.act_at
    limit p_limit
  loop
    begin
      if private.bot_send_offer(r.user_id, r.act_at) is not null then
        n_offer_sent := n_offer_sent + 1;
      end if;
    exception when others then
      n_failed := n_failed + 1;
    end;
  end loop;

  return jsonb_build_object(
    'proposal_accepted', n_proposal_accepted,
    'proposal_rejected', n_proposal_rejected,
    'paid', n_paid,
    'application_accepted', n_application_accepted,
    'application_rejected', n_application_rejected,
    'result_confirmed', n_result_confirmed,
    'result_disputed', n_result_disputed,
    'result_submitted', n_result_submitted,
    'correction_agreed', n_correction_agreed,
    'correction_disagreed', n_correction_disagreed,
    'offer_sent', n_offer_sent,
    'failed', n_failed
  );
end;
$$;

-- private 함수는 아무에게도 실행 권한을 주지 않습니다(pg_cron 작업과 SQL Editor에서만 실행).
revoke execute on all functions in schema private from public, anon, authenticated;

-- 5분마다 실행합니다. 같은 이름의 작업이 있으면 바꿔서 하나만 남깁니다.
select cron.schedule(
  'rallit-mock-bot',
  '*/5 * * * *',
  'select private.run_mock_bot()'
);
