-- 플레이어 탭 DB 정합성 수정입니다. 함수만 바꾸고 데이터는 지우거나 바꾸지 않습니다.
--
-- 1. 지난 기간 계산: 달·주 오프셋을 세션 시간대(UTC)로 더해, 서울 0~9시에는 '지난달'이 그 전 달이나
--    이번 달로 나왔습니다(get_ranking('MONTH', -1), get_player_stats의 지난달 순위).
--    서울 시간에서 오프셋을 더하는 private.period_bounds_offset을 더하고 ranking_with_change가 씁니다.
-- 2. 정원과 포인트 상한의 동시 처리: 제안 수락('내가 연 매치')과 호스트의 신청 수락은 매치 행을 잠근 뒤
--    인원을 세고, 포인트 기록은 시즌(달)마다 advisory lock으로 한 번에 하나씩 남깁니다.
-- 3. get_match_result: 확정 결과를 보는 다른 사용자에게는 이의 제기 내용(사유, 자세한 내용, 제기한 사람,
--    고친 스코어)을 보여 주지 않습니다.
-- 4. 지연 처리 5단계: 호스트 혼자 남아 성사되지 않은 일반·랠리 매치에는 참여 기록을 남기지 않습니다.
--    이미 남은 기록을 지우는 일은 이 migration에 넣지 않고 관리자가 따로 실행합니다.

-- ===========================================================================
-- 1. 지난 기간 계산
-- ===========================================================================

-- 기간의 시작과 끝을 서울 시간에서 오프셋만큼 옮겨 구합니다. p_offset 0은 p_at이 속한 기간,
-- -1은 그 앞 기간입니다. 서울 날짜의 1일(주는 월요일) 00:00에서 달·주를 더하므로
-- 세션 시간대(UTC)나 말일(예: 3월 31일의 한 달 전)에 따라 기간이 바뀌지 않습니다.
create function private.period_bounds_offset(
  p_period text,
  p_offset integer,
  p_at timestamptz,
  out period_start timestamptz,
  out period_end timestamptz
)
language sql
stable
set search_path = ''
as $$
  select
    b.local_start at time zone 'Asia/Seoul',
    (b.local_start + case when p_period = 'WEEK' then interval '1 week' else interval '1 month' end)
      at time zone 'Asia/Seoul'
  from (
    select case
      when p_period = 'WEEK'
        then date_trunc('week', p_at at time zone 'Asia/Seoul') + make_interval(weeks => p_offset)
      else date_trunc('month', p_at at time zone 'Asia/Seoul') + make_interval(months => p_offset)
    end as local_start
  ) b;
$$;

-- 기간 순위표에 '지난 기간 같은 시점' 순위를 붙입니다. 20261129230100과 같고 기간 계산만 바뀌었습니다.
create or replace function private.ranking_with_change(p_period text, p_offset integer)
returns table (
  user_id uuid,
  points integer,
  wins integer,
  losses integer,
  matches integer,
  points_rank integer,
  participation_rank integer,
  previous_points_rank integer,
  period_start timestamptz,
  period_end timestamptz
)
language plpgsql
stable
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_start timestamptz;
  v_end timestamptz;
  v_prev_start timestamptz;
  v_prev_end timestamptz;
  v_as_of timestamptz;
  v_prev_as_of timestamptz;
begin
  select b.period_start, b.period_end into v_start, v_end
  from private.period_bounds_offset(p_period, p_offset, now()) b;
  select b.period_start, b.period_end into v_prev_start, v_prev_end
  from private.period_bounds_offset(p_period, p_offset - 1, now()) b;
  v_as_of := least(now(), v_end);
  v_prev_as_of := least(v_prev_start + (v_as_of - v_start), v_prev_end);

  return query
  select
    s.user_id, s.points, s.wins, s.losses, s.matches, s.points_rank, s.participation_rank,
    ps.points_rank, v_start, v_end
  from private.standings(v_start, v_as_of) s
  left join private.standings(v_prev_start, v_prev_as_of) ps on ps.user_id = s.user_id;
end;
$$;

-- ===========================================================================
-- 2. 정원과 포인트 상한의 동시 처리
-- ===========================================================================

-- 제안 수락. 20261130022000과 같고 '내가 연 매치' 수락 때 매치 행을 잠급니다.
create or replace function private.accept_proposal(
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
    -- 매치 행을 잠근 뒤 인원을 셉니다. 동시에 수락해도 정원을 넘지 않습니다.
    perform 1 from public.matches m where m.id = v_p.match_id for update;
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

-- 호스트의 신청 수락·거절. 20261130022000과 같고 매치 행을 먼저 잠급니다.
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
  v_due timestamptz;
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

-- 확정된 결과의 포인트 기록. 20261129230100과 같고 시즌마다 한 번에 하나씩 기록합니다.
create or replace function private.record_result_points(
  p_result_id uuid,
  p_recorded_at timestamptz default now()
)
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  r record;
  v_uid uuid;
  v_my uuid[];
  v_opp uuid[];
  v_won boolean;
  v_outcome text;
  c record;
begin
  select res.*, m.starts_at, m.match_type
  into r
  from public.match_results res
  join public.matches m on m.id = res.match_id
  where res.id = p_result_id;

  if not found or r.status <> 'CONFIRMED' or r.match_type <> 'RANKING' then
    return;
  end if;

  -- 같은 시즌(서울 기준 달)의 포인트 기록을 한 번에 하나씩 남깁니다.
  -- 같은 상대 3경기 상한을 두 결과가 동시에 확정되며 함께 넘지 않게 합니다(트랜잭션이 끝나면 풀림).
  perform pg_advisory_xact_lock(
    hashtextextended(
      'rallit:ranking_points:' || to_char(r.starts_at at time zone 'Asia/Seoul', 'YYYY-MM'), 0
    )
  );

  foreach v_uid in array r.team_a || r.team_b loop
    if v_uid = any (r.team_a) then
      v_my := r.team_a;
      v_opp := r.team_b;
      v_won := r.winner_team = 'A';
    else
      v_my := r.team_b;
      v_opp := r.team_a;
      v_won := r.winner_team = 'B';
    end if;
    v_outcome := case
      when r.is_retired and v_won then 'RETIRE_WIN'
      when r.is_retired then 'RETIRE_LOSS'
      when v_won then 'WIN'
      else 'LOSS'
    end;

    select * into c from private.calc_points(v_uid, v_my, v_opp, r.starts_at, v_outcome);

    insert into public.ranking_points (
      user_id, match_id, result_id, played_at, season_month, outcome,
      base_points, upset_bonus, points, capped, opponent_ids, bonus_basis,
      my_rank_at_match, opponent_rank_at_match, my_ntrp_at_match, opponent_ntrp_at_match,
      recorded_at
    )
    values (
      v_uid, r.match_id, r.id, r.starts_at,
      (date_trunc('month', r.starts_at at time zone 'Asia/Seoul'))::date, v_outcome,
      c.base_points, c.upset_bonus, c.points, c.capped,
      (select array_agg(x order by x) from unnest(v_opp) as t(x)), c.bonus_basis,
      c.my_rank, c.opponent_rank, c.my_ntrp, c.opponent_ntrp,
      p_recorded_at
    )
    on conflict (user_id, match_id) do nothing;
  end loop;
end;
$$;

-- ===========================================================================
-- 3. 결과와 이의 제기 내용 공개 범위
-- ===========================================================================

-- 결과 확인·이의 제기·수정 요청 화면의 결과. 20261129230100과 같고 이의 제기 내용의 공개 범위만 좁혔습니다.
create or replace function public.get_match_result(p_match_id uuid)
returns table (
  result_id uuid,
  match_id uuid,
  submitted_by uuid,
  team_a uuid[],
  team_a_nicknames text[],
  team_b uuid[],
  team_b_nicknames text[],
  team_a_games integer[],
  team_b_games integer[],
  winner_team text,
  is_retired boolean,
  status text,
  submitted_at timestamptz,
  confirm_by timestamptz,
  confirmed_at timestamptz,
  auto_confirmed boolean,
  my_team text,
  dispute_id uuid,
  dispute_reason text,
  dispute_not_played_reason text,
  dispute_detail text,
  dispute_team_a_games integer[],
  dispute_team_b_games integer[],
  dispute_winner_team text,
  dispute_status text,
  dispute_respond_by timestamptz,
  dispute_raised_by uuid,
  dispute_created_at timestamptz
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
    res.id, res.match_id, res.submitted_by,
    res.team_a,
    (
      select array_agg(pp.nickname order by array_position(res.team_a, pp.user_id))
      from public.player_profiles pp where pp.user_id = any (res.team_a)
    ),
    res.team_b,
    (
      select array_agg(pp.nickname order by array_position(res.team_b, pp.user_id))
      from public.player_profiles pp where pp.user_id = any (res.team_b)
    ),
    res.team_a_games, res.team_b_games, res.winner_team, res.is_retired, res.status,
    res.submitted_at, res.confirm_by, res.confirmed_at, res.auto_confirmed,
    case
      when v_uid = any (res.team_a) then 'A'
      when v_uid = any (res.team_b) then 'B'
    end,
    d.id, d.reason, d.not_played_reason, d.detail, d.proposed_team_a_games,
    d.proposed_team_b_games, d.proposed_winner_team, d.status, d.respond_by, d.raised_by,
    d.created_at
  from public.match_results res
  -- 이의 제기 내용은 경기 참가자와 이의를 제기한 사람·받은 사람에게만 보여 줍니다.
  -- 확정 결과를 보는 다른 사용자에게는 이의 관련 열이 모두 null입니다.
  left join public.match_result_disputes d
    on d.result_id = res.id
    and (
      v_uid = any (res.team_a)
      or v_uid = any (res.team_b)
      or v_uid = d.raised_by
      or v_uid = d.respondent_id
    )
  where res.match_id = p_match_id
    and (res.status = 'CONFIRMED' or v_uid = any (res.team_a) or v_uid = any (res.team_b));
end;
$$;

-- ===========================================================================
-- 4. 성사되지 않은 일반·랠리 매치의 참여 기록
-- ===========================================================================

-- 지연 처리. 20261129230100과 같고 5단계만 바뀌었습니다.
create or replace function private.settle_due_items()
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  r record;
begin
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

-- private 함수는 아무에게도 실행 권한을 주지 않습니다.
revoke execute on all functions in schema private from public, anon, authenticated;
