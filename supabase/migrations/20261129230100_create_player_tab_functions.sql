-- 플레이어 탭의 DB 함수입니다.
--
-- private 스키마: 화면에서 부를 수 없는 내부 함수
--   지연 처리(settle_due_items), 순위 계산(standings), 포인트 계산(calc_points, record_result_points),
--   체험용 데이터(create_demo_activity)
-- public 스키마: 화면이 supabase.rpc()로 부르는 함수. 로그인한 사용자(authenticated)만 실행합니다.
--   쓰기 함수는 security definer로 테이블에 쓰고, 함수 안에서 auth.uid()로 권한과 상태를 검사합니다.
--   읽기 함수도 security definer로 다른 사람의 공개 정보만 골라 돌려줍니다.
--   그래서 보안 점검(Advisors)의 "Signed-In Users Can Execute SECURITY DEFINER Function"
--   경고가 public 함수마다 나옵니다. 의도한 것입니다.
--
-- 오류는 화면에 그대로 보여 줄 한국어 문구와 아래 코드(SQLSTATE)로 던집니다.
--   RL001 프로필 미완성, RL002 정원 초과, RL003 기한 지남, RL004 지금 상태에서 할 수 없음,
--   RL005 권한 없음, RL006 입력값 오류, RL007 중복, RL008 결과가 이미 입력됨
--
-- 기한이 지난 항목(응답 대기 제안, 수락 대기·입금 대기 신청, 확인 대기 결과, 수정 요청)은
-- cron 없이 함수를 부를 때마다 private.settle_due_items()가 먼저 정리합니다(지연 처리).

-- ===========================================================================
-- 내부 도우미
-- ===========================================================================

create function private.current_user_id()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception '로그인이 필요해요.' using errcode = 'RL005';
  end if;
  return v_uid;
end;
$$;

-- 기간(주·달)의 시작과 끝. 주는 서울 시간 월요일 00:00, 달은 1일 00:00에 시작합니다.
create function private.period_bounds(
  p_period text,
  p_at timestamptz,
  out period_start timestamptz,
  out period_end timestamptz
)
language sql
stable
set search_path = ''
as $$
  select
    case when p_period = 'WEEK'
      then date_trunc('week', p_at at time zone 'Asia/Seoul') at time zone 'Asia/Seoul'
      else date_trunc('month', p_at at time zone 'Asia/Seoul') at time zone 'Asia/Seoul'
    end,
    case when p_period = 'WEEK'
      then (date_trunc('week', p_at at time zone 'Asia/Seoul') + interval '1 week')
        at time zone 'Asia/Seoul'
      else (date_trunc('month', p_at at time zone 'Asia/Seoul') + interval '1 month')
        at time zone 'Asia/Seoul'
    end;
$$;

create function private.capacity_for(p_format text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when p_format in ('DOUBLES', 'MIXED_DOUBLES') then 4 else 2 end;
$$;

-- 세트 스코어를 검사하고 이긴 팀('A' 또는 'B')을 돌려줍니다.
-- 기권·중단 경기가 아니면 세트마다 승자가 있어야 하고, 이긴 세트 수가 같으면 안 됩니다.
create function private.winner_from_games(
  p_team_a_games integer[],
  p_team_b_games integer[],
  p_is_retired boolean
)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_sets integer := coalesce(cardinality(p_team_a_games), 0);
  v_a_sets integer := 0;
  v_b_sets integer := 0;
  i integer;
begin
  if v_sets not between 1 and 5 or coalesce(cardinality(p_team_b_games), 0) <> v_sets then
    raise exception '세트 스코어를 1~5세트로 입력해 주세요.' using errcode = 'RL006';
  end if;
  for i in 1..v_sets loop
    if p_team_a_games[i] is null or p_team_b_games[i] is null
      or p_team_a_games[i] not between 0 and 20 or p_team_b_games[i] not between 0 and 20 then
      raise exception '게임 수는 0~20 사이로 입력해 주세요.' using errcode = 'RL006';
    end if;
    if p_team_a_games[i] > p_team_b_games[i] then
      v_a_sets := v_a_sets + 1;
    elsif p_team_b_games[i] > p_team_a_games[i] then
      v_b_sets := v_b_sets + 1;
    elsif not p_is_retired then
      raise exception '%세트의 승자가 정해지지 않았어요.', i using errcode = 'RL006';
    end if;
  end loop;
  if v_a_sets > v_b_sets then
    return 'A';
  elsif v_b_sets > v_a_sets then
    return 'B';
  elsif p_is_retired then
    return null;
  end if;
  raise exception '이긴 세트 수가 같아요. 스코어를 확인해 주세요.' using errcode = 'RL006';
end;
$$;

-- ===========================================================================
-- 순위와 포인트
-- ===========================================================================

-- 기간 [p_from, p_to)의 순위표. 기간 안에 기록이 없는 사람은 나오지 않습니다.
-- 포인트순: 포인트, 참여 경기 수, 그 포인트에 먼저 도달한 순
-- 참여순: 참여 경기 수, 포인트, 먼저 도달한 순
-- p_exclude_match를 주면 그 경기를 빼고 계산합니다(랭킹 변화 화면의 '반영 전 순위').
create function private.standings(
  p_from timestamptz,
  p_to timestamptz,
  p_exclude_match uuid default null
)
returns table (
  user_id uuid,
  points integer,
  wins integer,
  losses integer,
  matches integer,
  reached_at timestamptz,
  points_rank integer,
  participation_rank integer
)
language sql
stable
set search_path = ''
as $$
  with agg as (
    select
      rp.user_id,
      sum(rp.points)::integer as points,
      (count(*) filter (where rp.outcome in ('WIN', 'RETIRE_WIN')))::integer as wins,
      (count(*) filter (where rp.outcome in ('LOSS', 'RETIRE_LOSS', 'NO_SHOW')))::integer as losses,
      count(*)::integer as matches,
      max(rp.recorded_at) filter (where rp.points > 0) as reached_at
    from public.ranking_points rp
    where rp.played_at >= p_from
      and rp.played_at < p_to
      and (p_exclude_match is null or rp.match_id <> p_exclude_match)
    group by rp.user_id
  )
  select
    a.user_id,
    a.points,
    a.wins,
    a.losses,
    a.matches,
    a.reached_at,
    (row_number() over (
      order by a.points desc, a.matches desc, a.reached_at asc nulls last, a.user_id
    ))::integer,
    (row_number() over (
      order by a.matches desc, a.points desc, a.reached_at asc nulls last, a.user_id
    ))::integer
  from agg a;
$$;

-- 기간 순위표에 '지난 기간 같은 시점' 순위를 붙입니다. p_offset 0은 이번 기간, -1은 지난 기간입니다.
-- 예: 이번 주 수요일 15시라면 지난주 수요일 15시까지의 순위와 비교합니다.
create function private.ranking_with_change(p_period text, p_offset integer)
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
  v_at timestamptz;
  v_start timestamptz;
  v_end timestamptz;
  v_prev_start timestamptz;
  v_prev_end timestamptz;
  v_as_of timestamptz;
  v_prev_as_of timestamptz;
begin
  v_at := now() + case
    when p_period = 'WEEK' then make_interval(weeks => p_offset)
    else make_interval(months => p_offset)
  end;
  select b.period_start, b.period_end into v_start, v_end
  from private.period_bounds(p_period, v_at) b;
  select b.period_start, b.period_end into v_prev_start, v_prev_end
  from private.period_bounds(p_period, v_start - interval '1 second') b;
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

-- 이번 달(시즌) 순위. 배지(랭킹 N위)에 씁니다.
create function private.month_ranks()
returns table (user_id uuid, points_rank integer)
language sql
stable
set search_path = ''
as $$
  select s.user_id, s.points_rank
  from private.period_bounds('MONTH', now()) b
  cross join lateral private.standings(b.period_start, now()) s;
$$;

-- 한 사람이 받을 포인트를 계산합니다(저장하지 않음).
-- 기본: 승리 3, 패배 1, 기권승 3, 기권패·노쇼 0
-- 이변 보너스(일반 승리일 때만, 최대 +3): 경기 시작 시점의 이번 시즌 순위로 비교합니다.
--   두 팀 모두 순위가 있으면 상대 팀(복식은 평균 순위)이 1~4위 높을 때 +1, 5~9위 +2, 10위 이상 +3
--   한쪽이라도 순위가 없으면 상대 NTRP(복식은 평균)가 0.5 높을 때 +1, 1.0 +2, 1.5 이상 +3
--   기권승에는 보너스를 주지 않습니다.
-- 같은 상대(복식은 같은 상대 팀)와는 한 시즌에 3경기까지만 포인트를 줍니다.
create function private.calc_points(
  p_user_id uuid,
  p_my_team uuid[],
  p_opp_team uuid[],
  p_played_at timestamptz,
  p_outcome text
)
returns table (
  base_points integer,
  upset_bonus integer,
  points integer,
  capped boolean,
  bonus_basis text,
  my_rank numeric,
  opponent_rank numeric,
  my_ntrp numeric,
  opponent_ntrp numeric
)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_season_start timestamptz;
  v_my_ranked integer;
  v_opp_ranked integer;
  v_diff numeric;
  v_prior integer;
  v_opp_sorted uuid[];
begin
  select b.period_start into v_season_start from private.period_bounds('MONTH', p_played_at) b;

  base_points := case p_outcome
    when 'WIN' then 3
    when 'LOSS' then 1
    when 'RETIRE_WIN' then 3
    else 0
  end;

  with st as (
    select s.user_id, s.points_rank from private.standings(v_season_start, p_played_at) s
  )
  select
    (select avg(st.points_rank) from st where st.user_id = any (p_my_team)),
    (select count(*) from st where st.user_id = any (p_my_team)),
    (select avg(st.points_rank) from st where st.user_id = any (p_opp_team)),
    (select count(*) from st where st.user_id = any (p_opp_team))
  into my_rank, v_my_ranked, opponent_rank, v_opp_ranked;

  select avg(coalesce(pp.ntrp_value, 3.0)) into my_ntrp
  from public.player_profiles pp where pp.user_id = any (p_my_team);
  select avg(coalesce(pp.ntrp_value, 3.0)) into opponent_ntrp
  from public.player_profiles pp where pp.user_id = any (p_opp_team);

  upset_bonus := 0;
  if v_my_ranked = cardinality(p_my_team) and v_opp_ranked = cardinality(p_opp_team) then
    bonus_basis := 'RANK';
    -- 순위 숫자가 작을수록 높은 순위입니다. 양수면 상대가 더 높습니다.
    v_diff := my_rank - opponent_rank;
    if p_outcome = 'WIN' then
      upset_bonus := case
        when v_diff >= 10 then 3
        when v_diff >= 5 then 2
        when v_diff >= 1 then 1
        else 0
      end;
    end if;
  else
    bonus_basis := 'NTRP';
    v_diff := opponent_ntrp - my_ntrp;
    if p_outcome = 'WIN' then
      upset_bonus := case
        when v_diff >= 1.5 then 3
        when v_diff >= 1.0 then 2
        when v_diff >= 0.5 then 1
        else 0
      end;
    end if;
  end if;

  select array_agg(x order by x) into v_opp_sorted from unnest(p_opp_team) as t(x);
  select count(*) into v_prior
  from public.ranking_points rp
  where rp.user_id = p_user_id
    and rp.season_month = (v_season_start at time zone 'Asia/Seoul')::date
    and rp.outcome <> 'PARTICIPATION'
    and not rp.capped
    and rp.opponent_ids = v_opp_sorted;

  capped := v_prior >= 3 and p_outcome <> 'PARTICIPATION';
  points := case when capped then 0 else base_points + upset_bonus end;
  return next;
end;
$$;

-- 확정된 결과의 포인트를 참가자마다 한 줄씩 남깁니다. 이미 있으면 건너뜁니다.
create function private.record_result_points(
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
-- 지연 처리: 기한이 지난 항목을 정리합니다. 읽기·쓰기 함수가 먼저 부릅니다.
-- ===========================================================================
create function private.settle_due_items()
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

  -- 5. 끝난 일반·랠리 매치는 확정 참가자에게 참여 기록(0점)을 남깁니다.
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
  on conflict (user_id, match_id) do nothing;
end;
$$;

-- ===========================================================================
-- 프로필 완성
-- ===========================================================================

-- 프로필 완성 화면의 [완료]. 활동 지역 1~3개, 선호 시간대와 경기 방식 1개 이상이 필요합니다.
-- 처음 저장하면 profile_completed_at이 채워지고 소셜 첫 화면의 배너가 사라집니다.
create function public.save_player_profile(
  p_activity_districts text[],
  p_preferred_time_slots text[],
  p_preferred_formats text[],
  p_accepts_proposals boolean
)
returns public.player_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_row public.player_profiles;
begin
  if coalesce(cardinality(p_activity_districts), 0) not between 1 and 3 then
    raise exception '활동 지역은 1~3개 골라 주세요.' using errcode = 'RL006';
  end if;
  if coalesce(cardinality(p_preferred_time_slots), 0) = 0 then
    raise exception '선호 시간대를 하나 이상 골라 주세요.' using errcode = 'RL006';
  end if;
  if coalesce(cardinality(p_preferred_formats), 0) = 0 then
    raise exception '선호 경기 방식을 하나 이상 골라 주세요.' using errcode = 'RL006';
  end if;

  begin
    update public.player_profiles
    set activity_districts = array(select distinct x from unnest(p_activity_districts) as t(x)),
        preferred_time_slots = array(select distinct x from unnest(p_preferred_time_slots) as t(x)),
        preferred_formats = array(select distinct x from unnest(p_preferred_formats) as t(x)),
        accepts_proposals = coalesce(p_accepts_proposals, false),
        profile_completed_at = coalesce(profile_completed_at, now()),
        updated_at = now()
    where user_id = v_uid
    returning * into v_row;
  exception when check_violation then
    raise exception '고를 수 없는 값이 있어요. 다시 골라 주세요.' using errcode = 'RL006';
  end;

  if v_row.user_id is null then
    raise exception '프로필을 찾지 못했어요.' using errcode = 'RL004';
  end if;
  return v_row;
end;
$$;

-- ===========================================================================
-- 경기 제안
-- ===========================================================================

-- 경기 제안 보내기. p_match_id를 주면 '내가 연 매치에서 고르기', 없으면 '새로 입력'입니다.
-- 응답 기한은 제안 후 24시간과 경기 시작 1시간 전 중 이른 시각입니다.
-- 자리는 보류하지 않고, 받는 사람이 수락할 때 정원을 확인합니다.
create function public.send_match_proposal(
  p_receiver_id uuid,
  p_match_id uuid default null,
  p_starts_at timestamptz default null,
  p_ends_at timestamptz default null,
  p_court_id uuid default null,
  p_court_note text default null,
  p_format text default null,
  p_fee_per_person integer default null,
  p_is_ranking boolean default false,
  p_message text default null
)
returns public.match_proposals
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_sender public.player_profiles;
  v_receiver public.player_profiles;
  v_card public.match_cards;
  v_row public.match_proposals;
  v_mode text;
  v_type text;
  v_format text;
  v_starts timestamptz;
  v_ends timestamptz;
  v_court uuid;
  v_note text;
  v_fee integer;
  v_ntrp_min numeric;
  v_ntrp_max numeric;
  v_respond_by timestamptz;
begin
  perform private.settle_due_items();

  select * into v_sender from public.player_profiles where user_id = v_uid;
  if v_sender.profile_completed_at is null then
    raise exception '경기를 제안하려면 먼저 프로필을 완성해 주세요.' using errcode = 'RL001';
  end if;
  if p_receiver_id is null or p_receiver_id = v_uid then
    raise exception '제안할 플레이어를 다시 골라 주세요.' using errcode = 'RL006';
  end if;

  select * into v_receiver from public.player_profiles where user_id = p_receiver_id;
  if v_receiver.user_id is null
    or not v_receiver.onboarding_completed
    or not v_receiver.accepts_proposals then
    raise exception '이 플레이어는 지금 경기 제안을 받지 않아요.' using errcode = 'RL005';
  end if;

  if exists (
    select 1 from public.match_proposals mp
    where mp.sender_id = v_uid and mp.receiver_id = p_receiver_id and mp.status = 'PENDING'
  ) then
    raise exception '이미 응답을 기다리는 제안이 있어요.' using errcode = 'RL007';
  end if;

  if char_length(p_message) > 50 then
    raise exception '한 줄 메시지는 50자까지 쓸 수 있어요.' using errcode = 'RL006';
  end if;

  if p_match_id is not null then
    select * into v_card from public.match_cards mc where mc.id = p_match_id;
    if v_card.id is null or v_card.host_id <> v_uid then
      raise exception '내가 연 매치만 고를 수 있어요.' using errcode = 'RL005';
    end if;
    if v_card.match_state <> 'RECRUITING' then
      raise exception '모집 중인 매치만 고를 수 있어요.' using errcode = 'RL004';
    end if;
    if v_card.active_count >= v_card.capacity then
      raise exception '이미 정원이 찬 매치예요.' using errcode = 'RL002';
    end if;
    if exists (
      select 1 from public.match_participants mp
      where mp.match_id = p_match_id
        and mp.user_id = p_receiver_id
        and mp.status in ('PAYMENT_PENDING', 'CONFIRMED')
    ) then
      raise exception '이미 이 매치에 참가한 플레이어예요.' using errcode = 'RL007';
    end if;
    v_mode := 'EXISTING_MATCH';
    v_type := v_card.match_type;
    v_format := v_card.format;
    v_starts := v_card.starts_at;
    v_ends := v_card.ends_at;
    v_court := v_card.court_id;
    v_note := v_card.court_note;
    v_fee := v_card.fee_per_person;
    v_ntrp_min := v_card.ntrp_min;
    v_ntrp_max := v_card.ntrp_max;
  else
    if p_starts_at is null or p_ends_at is null or p_court_id is null
      or p_format is null or p_fee_per_person is null then
      raise exception '일시, 코트, 경기 방식, 참가비를 모두 채워 주세요.' using errcode = 'RL006';
    end if;
    if p_format not in ('SINGLES', 'RALLY', 'DOUBLES', 'MIXED_DOUBLES') then
      raise exception '경기 방식을 다시 골라 주세요.' using errcode = 'RL006';
    end if;
    if coalesce(p_is_ranking, false) and p_format = 'RALLY' then
      raise exception '랠리는 랭킹 매치로 제안할 수 없어요.' using errcode = 'RL006';
    end if;
    if p_ends_at <= p_starts_at or p_ends_at - p_starts_at > interval '6 hours' then
      raise exception '끝나는 시각을 확인해 주세요.' using errcode = 'RL006';
    end if;
    if p_starts_at > now() + interval '60 days' then
      raise exception '60일 안의 경기만 제안할 수 있어요.' using errcode = 'RL006';
    end if;
    if p_fee_per_person not between 0 and 100000 then
      raise exception '참가비는 0원에서 100,000원 사이로 적어 주세요.' using errcode = 'RL006';
    end if;
    if not exists (select 1 from public.courts c where c.id = p_court_id) then
      raise exception '코트를 다시 골라 주세요.' using errcode = 'RL006';
    end if;
    v_mode := 'NEW_MATCH';
    v_type := case
      when p_format = 'RALLY' then 'RALLY'
      when coalesce(p_is_ranking, false) then 'RANKING'
      else 'GENERAL'
    end;
    v_format := p_format;
    v_starts := p_starts_at;
    v_ends := p_ends_at;
    v_court := p_court_id;
    v_note := nullif(btrim(p_court_note), '');
    v_fee := p_fee_per_person;
    v_ntrp_min := least(v_sender.ntrp_value, v_receiver.ntrp_value);
    v_ntrp_max := greatest(v_sender.ntrp_value, v_receiver.ntrp_value);
  end if;

  v_respond_by := least(now() + interval '24 hours', v_starts - interval '1 hour');
  if v_respond_by <= now() then
    raise exception '경기 시작 1시간 전까지만 제안할 수 있어요.' using errcode = 'RL003';
  end if;

  begin
    insert into public.match_proposals (
      sender_id, receiver_id, mode, match_id, match_type, format, starts_at, ends_at,
      court_id, court_note, fee_per_person, ntrp_min, ntrp_max, message, respond_by
    )
    values (
      v_uid, p_receiver_id, v_mode, p_match_id, v_type, v_format, v_starts, v_ends,
      v_court, v_note, v_fee, v_ntrp_min, v_ntrp_max, nullif(btrim(p_message), ''), v_respond_by
    )
    returning * into v_row;
  exception when unique_violation then
    raise exception '이미 응답을 기다리는 제안이 있어요.' using errcode = 'RL007';
  end;
  return v_row;
end;
$$;

-- 받은 제안 수락. 호스트 재승인 없이 바로 입금 대기(참가비가 0원이면 확정)가 됩니다.
-- '새로 입력' 제안은 이때 매치를 만듭니다(호스트는 보낸 사람).
-- 같은 시간대에 넣어 둔 내 다른 '수락 대기' 신청은 자동으로 취소합니다.
-- 입금 기한은 수락 후 24시간과 경기 시작 1시간 전 중 이른 시각입니다.
create function public.accept_match_proposal(p_proposal_id uuid)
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
#variable_conflict use_column
declare
  v_uid uuid := private.current_user_id();
  v_p public.match_proposals;
  v_card public.match_cards;
  v_match_id uuid;
  v_status text;
  v_due timestamptz;
  v_canceled integer;
begin
  perform private.settle_due_items();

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
    v_due := least(now() + interval '24 hours', v_p.starts_at - interval '1 hour');
  end if;

  insert into public.match_participants (
    match_id, user_id, status, source, payment_due_at, paid_at, status_changed_at
  )
  values (
    v_match_id, v_uid, v_status, 'PROPOSAL', v_due,
    case when v_status = 'CONFIRMED' then now() end, now()
  )
  on conflict (match_id, user_id) do update
    set status = excluded.status,
        source = excluded.source,
        payment_due_at = excluded.payment_due_at,
        paid_at = excluded.paid_at,
        status_changed_at = excluded.status_changed_at;

  update public.match_proposals
  set status = 'ACCEPTED', responded_at = now(), match_id = v_match_id
  where id = v_p.id;

  with canceled as (
    update public.match_participants mp
    set status = 'CANCELED', status_changed_at = now()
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

-- 받은 제안 거절
create function public.reject_match_proposal(p_proposal_id uuid)
returns public.match_proposals
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_row public.match_proposals;
begin
  perform private.settle_due_items();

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
  set status = 'REJECTED', responded_at = now()
  where id = v_row.id
  returning * into v_row;
  return v_row;
end;
$$;

-- 거절·만료(또는 수락·취소)된 제안을 내 목록에서 지웁니다(X). 상대에게는 알리지 않습니다.
create function public.hide_match_proposal(p_proposal_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_row public.match_proposals;
begin
  perform private.settle_due_items();

  select * into v_row from public.match_proposals mp where mp.id = p_proposal_id;
  if v_row.id is null or v_uid not in (v_row.sender_id, v_row.receiver_id) then
    raise exception '제안을 찾지 못했어요.' using errcode = 'RL005';
  end if;
  if v_row.status = 'PENDING' then
    raise exception '응답을 기다리는 제안은 지울 수 없어요.' using errcode = 'RL004';
  end if;

  if v_row.sender_id = v_uid then
    update public.match_proposals
    set sender_hidden_at = coalesce(sender_hidden_at, now())
    where id = v_row.id;
  else
    update public.match_proposals
    set receiver_hidden_at = coalesce(receiver_hidden_at, now())
    where id = v_row.id;
  end if;
end;
$$;

-- ===========================================================================
-- 매치 신청과 입금 체험
-- ===========================================================================

-- 매치 신청(수락 대기). 호스트가 수락하는 화면은 이번 범위가 아닙니다.
create function public.apply_to_match(p_match_id uuid)
returns public.match_participants
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_card public.match_cards;
  v_row public.match_participants;
begin
  perform private.settle_due_items();

  select * into v_card from public.match_cards mc where mc.id = p_match_id;
  if v_card.id is null then
    raise exception '매치를 찾지 못했어요.' using errcode = 'RL004';
  end if;
  if v_card.host_id = v_uid then
    raise exception '내가 연 매치에는 신청할 수 없어요.' using errcode = 'RL004';
  end if;
  if v_card.match_state <> 'RECRUITING' then
    raise exception '모집 중인 매치에만 신청할 수 있어요.' using errcode = 'RL004';
  end if;

  select * into v_row
  from public.match_participants mp
  where mp.match_id = p_match_id and mp.user_id = v_uid
  for update;
  if v_row.id is not null and v_row.status in ('PENDING', 'PAYMENT_PENDING', 'CONFIRMED') then
    raise exception '이미 신청한 매치예요.' using errcode = 'RL007';
  end if;

  insert into public.match_participants (match_id, user_id, status, source, status_changed_at)
  values (p_match_id, v_uid, 'PENDING', 'APPLICATION', now())
  on conflict (match_id, user_id) do update
    set status = 'PENDING',
        source = 'APPLICATION',
        payment_due_at = null,
        paid_at = null,
        status_changed_at = now()
  returning * into v_row;
  return v_row;
end;
$$;

-- 신청 취소(수락 대기·입금 대기). 호스트는 쓸 수 없습니다.
create function public.cancel_match_application(p_match_id uuid)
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
  where mp.match_id = p_match_id
    and mp.user_id = v_uid
    and mp.source <> 'HOST'
    and mp.status in ('PENDING', 'PAYMENT_PENDING')
  returning * into v_row;

  if v_row.id is null then
    raise exception '취소할 수 있는 신청이 없어요.' using errcode = 'RL004';
  end if;
  return v_row;
end;
$$;

-- 입금 체험: 프로토타입에서는 결제(PG)를 붙이지 않고, 결제가 끝난 것으로 보고 확정으로 바꿉니다.
create function public.pay_match_fee(p_match_id uuid)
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
  set status = 'CONFIRMED', paid_at = now(), status_changed_at = now()
  where id = v_row.id
  returning * into v_row;
  return v_row;
end;
$$;

-- ===========================================================================
-- 경기 결과
-- ===========================================================================

-- 결과 입력(랭킹 매치). 경기가 끝난 뒤 3일 안에 확정 참가자 누구나 먼저 입력할 수 있습니다.
-- 단식은 나 대 상대, 복식은 나와 p_partner_id 대 나머지 두 명입니다(한 명이 대표로 입력).
-- p_team_a_games는 내 팀, p_team_b_games는 상대 팀의 세트별 게임 수입니다.
-- 기권·중단 경기는 p_retired_my_team_won으로 이긴 팀을 정합니다.
-- 입력하면 상대 팀이 48시간 안에 확인합니다. 응답이 없으면 자동 확인됩니다.
create function public.submit_match_result(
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
declare
  v_uid uuid := private.current_user_id();
  v_match public.matches;
  v_players uuid[];
  v_team_a uuid[];
  v_team_b uuid[];
  v_winner text;
  v_row public.match_results;
begin
  perform private.settle_due_items();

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
  if now() < v_match.ends_at then
    raise exception '경기가 끝난 뒤에 결과를 입력할 수 있어요.' using errcode = 'RL004';
  end if;
  if now() > v_match.ends_at + interval '3 days' then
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
      winner_team, is_retired, confirm_by
    )
    values (
      p_match_id, v_uid, v_team_a, v_team_b, p_team_a_games, p_team_b_games,
      v_winner, coalesce(p_is_retired, false), now() + interval '48 hours'
    )
    returning * into v_row;
  exception when unique_violation then
    raise exception '이미 결과가 입력됐어요. 결과 확인 화면에서 확인해 주세요.'
      using errcode = 'RL008';
  end;
  return v_row;
end;
$$;

-- 결과 확인. 상대 팀 중 한 명이 확인하면 확정되고 포인트가 반영됩니다.
-- 이미 자동 확인된 결과면 그대로 돌려줍니다.
create function public.confirm_match_result(p_result_id uuid)
returns public.match_results
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_row public.match_results;
begin
  perform private.settle_due_items();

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
  set status = 'CONFIRMED', confirmed_at = now(), confirmed_by = v_uid
  where id = v_row.id
  returning * into v_row;
  perform private.record_result_points(v_row.id, now());
  return v_row;
end;
$$;

-- 이의 제기. 상대 팀이 확인 기한 안에 합니다. 이의가 걸리면 랭킹 반영이 멈춥니다.
-- 스코어가 달라요: 고친 스코어(p_team_a_games = 입력한 사람의 팀, p_team_b_games = 내 팀)가 필요합니다.
-- 승패가 반대예요: 스코어를 주지 않으면 두 팀의 게임 수를 서로 바꿔 수정 요청합니다.
-- 두 경우 입력한 사람에게 수정 요청이 가고 48시간 안에 응답해야 합니다.
-- 경기를 하지 않았어요(상황 필수)와 기타는 자세한 내용이 필수이고 바로 운영진 확인입니다.
create function public.dispute_match_result(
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
declare
  v_uid uuid := private.current_user_id();
  v_res public.match_results;
  v_row public.match_result_disputes;
  v_detail text := nullif(btrim(p_detail), '');
  v_a integer[];
  v_b integer[];
  v_winner text;
begin
  perform private.settle_due_items();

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
    proposed_team_a_games, proposed_team_b_games, proposed_winner_team, status, respond_by
  )
  values (
    v_res.id, v_uid, v_res.submitted_by, p_reason,
    case when p_reason = 'NOT_PLAYED' then p_not_played_reason end,
    v_detail, v_a, v_b, v_winner,
    case when p_reason in ('SCORE_MISMATCH', 'WINNER_REVERSED')
      then 'AWAITING_SUBMITTER' else 'ADMIN_REVIEW' end,
    case when p_reason in ('SCORE_MISMATCH', 'WINNER_REVERSED')
      then now() + interval '48 hours' end
  )
  returning * into v_row;

  update public.match_results
  set status = case when v_row.status = 'AWAITING_SUBMITTER' then 'DISPUTED' else 'ADMIN_REVIEW' end
  where id = v_res.id;
  return v_row;
end;
$$;

-- 결과 수정 요청에 응답(결과를 입력한 사람). 동의하면 고친 결과로 바로 확정되고 포인트가 반영됩니다.
-- 동의하지 않으면 운영진 확인으로 넘어가고 랭킹 반영은 멈춘 채로 둡니다.
create function public.respond_to_result_correction(p_dispute_id uuid, p_agree boolean)
returns public.match_results
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_d public.match_result_disputes;
  v_res public.match_results;
begin
  perform private.settle_due_items();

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
    set status = 'ACCEPTED', responded_at = now()
    where id = v_d.id;
    update public.match_results
    set team_a_games = v_d.proposed_team_a_games,
        team_b_games = v_d.proposed_team_b_games,
        winner_team = v_d.proposed_winner_team,
        status = 'CONFIRMED',
        confirmed_at = now(),
        confirmed_by = v_uid
    where id = v_d.result_id
    returning * into v_res;
    perform private.record_result_points(v_res.id, now());
  else
    update public.match_result_disputes
    set status = 'ADMIN_REVIEW', responded_at = now()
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
-- 읽기 함수
-- ===========================================================================

-- 소셜 화면의 받은 제안·보낸 제안. 응답 대기 제안과, 응답·만료 후 7일이 지나지 않았고
-- 내가 지우지 않은 제안을 돌려줍니다. 상대의 공개 정보와 이번 달 순위를 붙입니다.
create function public.list_my_proposals()
returns table (
  id uuid,
  direction text,
  status text,
  mode text,
  counterpart_id uuid,
  counterpart_nickname text,
  counterpart_ntrp text,
  counterpart_tennis_started_on date,
  counterpart_month_rank integer,
  match_id uuid,
  match_type text,
  format text,
  starts_at timestamptz,
  ends_at timestamptz,
  court_id uuid,
  court_name text,
  court_district text,
  court_note text,
  fee_per_person integer,
  ntrp_min numeric,
  ntrp_max numeric,
  message text,
  respond_by timestamptz,
  responded_at timestamptz,
  created_at timestamptz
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
    p.id,
    case when p.sender_id = v_uid then 'SENT' else 'RECEIVED' end,
    p.status,
    p.mode,
    cp.user_id,
    cp.nickname,
    cp.ntrp,
    cp.tennis_started_on,
    mr.points_rank,
    p.match_id,
    p.match_type,
    p.format,
    p.starts_at,
    p.ends_at,
    p.court_id,
    c.name,
    c.district,
    p.court_note,
    p.fee_per_person,
    p.ntrp_min,
    p.ntrp_max,
    p.message,
    p.respond_by,
    p.responded_at,
    p.created_at
  from public.match_proposals p
  join public.player_profiles cp
    on cp.user_id = case when p.sender_id = v_uid then p.receiver_id else p.sender_id end
  join public.courts c on c.id = p.court_id
  left join private.month_ranks() mr on mr.user_id = cp.user_id
  where (
      (p.sender_id = v_uid and p.sender_hidden_at is null)
      or (p.receiver_id = v_uid and p.receiver_hidden_at is null)
    )
    and (
      p.status = 'PENDING'
      or coalesce(p.responded_at, p.respond_by) > now() - interval '7 days'
    )
  order by p.created_at desc;
end;
$$;

-- 경기 제안을 받는 플레이어(나 제외)와 나와 맞는 이유.
-- 실력 비슷: NTRP 차이 0.5 이하, 같은 지역: 활동 지역이 하나 이상 겹침,
-- 시간 맞음: 선호 시간대가 하나 이상 겹침. 내 프로필이 미완성이면 실력만 봅니다.
-- '나와 맞는 플레이어'는 셋 중 하나라도 맞는 사람, '랭킹 매치 상대 찾기'는 전체에서 고릅니다.
create function public.list_proposal_players()
returns table (
  user_id uuid,
  nickname text,
  ntrp text,
  tennis_started_on date,
  activity_districts text[],
  preferred_time_slots text[],
  preferred_formats text[],
  month_rank integer,
  similar_level boolean,
  same_area boolean,
  time_match boolean
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := private.current_user_id();
  v_me public.player_profiles;
  v_complete boolean;
begin
  select * into v_me from public.player_profiles where user_id = v_uid;
  v_complete := v_me.profile_completed_at is not null;

  return query
  with candidates as (
    select
      pp.*,
      (pp.ntrp_value is not null and v_me.ntrp_value is not null
        and abs(pp.ntrp_value - v_me.ntrp_value) <= 0.5) as similar_level,
      (v_complete and pp.activity_districts && v_me.activity_districts) as same_area,
      (v_complete and pp.preferred_time_slots && v_me.preferred_time_slots) as time_match
    from public.player_profiles pp
    where pp.accepts_proposals
      and pp.onboarding_completed
      and pp.user_id <> v_uid
  )
  select
    c.user_id, c.nickname, c.ntrp, c.tennis_started_on, c.activity_districts,
    c.preferred_time_slots, c.preferred_formats, mr.points_rank,
    c.similar_level, c.same_area, c.time_match
  from candidates c
  left join private.month_ranks() mr on mr.user_id = c.user_id
  order by
    (c.similar_level::integer + c.same_area::integer + c.time_match::integer) desc,
    abs(coalesce(c.ntrp_value, 3.0) - coalesce(v_me.ntrp_value, 3.0)),
    mr.points_rank nulls last,
    c.nickname;
end;
$$;

-- 최근 함께 친 사람: 내가 확정 참가자였던 최근 경기 5개(시작 시각이 지난 경기)의 다른 참가자
create function public.list_recent_partners()
returns table (
  user_id uuid,
  nickname text,
  ntrp text,
  tennis_started_on date,
  accepts_proposals boolean,
  month_rank integer,
  last_played_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := private.current_user_id();
begin
  return query
  with my_matches as (
    select m.id, m.starts_at
    from public.match_participants mp
    join public.matches m on m.id = mp.match_id
    where mp.user_id = v_uid
      and mp.status = 'CONFIRMED'
      and m.status = 'OPEN'
      and m.starts_at < now()
    order by m.starts_at desc
    limit 5
  ),
  partners as (
    select o.user_id, max(mm.starts_at) as last_played_at
    from my_matches mm
    join public.match_participants o
      on o.match_id = mm.id and o.status = 'CONFIRMED' and o.user_id <> v_uid
    group by o.user_id
  )
  select
    pp.user_id, pp.nickname, pp.ntrp, pp.tennis_started_on, pp.accepts_proposals,
    mr.points_rank, pa.last_played_at
  from partners pa
  join public.player_profiles pp on pp.user_id = pa.user_id
  left join private.month_ranks() mr on mr.user_id = pa.user_id
  order by pa.last_played_at desc, pp.nickname;
end;
$$;

-- 플레이어 프로필 화면의 숫자: 이번 달 순위·포인트·변동·전적·참여, 이번 주 순위,
-- 지난달 최종 순위(N월 N위 배지), 나와의 전적(내 기준), 후기 수와 태그별 개수.
create function public.get_player_stats(p_user_id uuid)
returns table (
  user_id uuid,
  month_rank integer,
  month_points integer,
  month_rank_change integer,
  month_wins integer,
  month_losses integer,
  month_matches integer,
  week_rank integer,
  week_points integer,
  last_month_rank integer,
  my_wins_against integer,
  my_losses_against integer,
  review_count integer,
  review_tag_counts jsonb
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
    pp.user_id,
    m.points_rank,
    coalesce(m.points, 0),
    m.previous_points_rank - m.points_rank,
    coalesce(m.wins, 0),
    coalesce(m.losses, 0),
    coalesce(m.matches, 0),
    w.points_rank,
    coalesce(w.points, 0),
    lm.points_rank,
    (
      select count(*)::integer from public.ranking_points rp
      where rp.user_id = v_uid and p_user_id = any (rp.opponent_ids)
        and rp.outcome in ('WIN', 'RETIRE_WIN')
    ),
    (
      select count(*)::integer from public.ranking_points rp
      where rp.user_id = v_uid and p_user_id = any (rp.opponent_ids)
        and rp.outcome in ('LOSS', 'RETIRE_LOSS', 'NO_SHOW')
    ),
    (select count(*)::integer from public.player_reviews r where r.reviewee_id = p_user_id),
    coalesce((
      select jsonb_object_agg(t.tag, t.cnt)
      from (
        select x as tag, count(*) as cnt
        from public.player_reviews r, unnest(r.tags) as u(x)
        where r.reviewee_id = p_user_id
        group by x
      ) t
    ), '{}'::jsonb)
  from public.player_profiles pp
  left join private.ranking_with_change('MONTH', 0) m on m.user_id = pp.user_id
  left join private.ranking_with_change('WEEK', 0) w on w.user_id = pp.user_id
  left join private.ranking_with_change('MONTH', -1) lm on lm.user_id = pp.user_id
  where pp.user_id = p_user_id;
end;
$$;

-- 플레이어의 최근 경기(랭킹 매치 결과와 일반·랠리 매치 참여). 점수는 그 플레이어 기준입니다.
create function public.get_player_recent_matches(p_user_id uuid, p_limit integer default 3)
returns table (
  match_id uuid,
  played_at timestamptz,
  match_type text,
  format text,
  outcome text,
  my_games integer[],
  opponent_games integer[],
  opponent_nicknames text[],
  participant_count integer
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform private.current_user_id();
  perform private.settle_due_items();

  return query
  select
    rp.match_id,
    rp.played_at,
    m.match_type,
    m.format,
    rp.outcome,
    case when p_user_id = any (res.team_a) then res.team_a_games else res.team_b_games end,
    case when p_user_id = any (res.team_a) then res.team_b_games else res.team_a_games end,
    (
      select array_agg(op.nickname order by op.nickname)
      from public.player_profiles op
      where op.user_id = any (rp.opponent_ids)
    ),
    (
      select count(*)::integer from public.match_participants mp
      where mp.match_id = m.id and mp.status = 'CONFIRMED'
    )
  from public.ranking_points rp
  join public.matches m on m.id = rp.match_id
  left join public.match_results res on res.id = rp.result_id
  where rp.user_id = p_user_id
  order by rp.played_at desc
  limit least(greatest(coalesce(p_limit, 3), 1), 20);
end;
$$;

-- 매치 현황·참여 대기: 내 참가 기록과 매치 카드.
-- 수락 대기·입금 대기·확정은 모두, 끝난 신청(거절됨·취소함·만료)은 7일 동안만 돌려줍니다.
create function public.list_my_matches()
returns table (
  match_id uuid,
  my_status text,
  my_source text,
  is_host boolean,
  payment_due_at timestamptz,
  paid_at timestamptz,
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
  match_state text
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
    mc.id, mp.status, mp.source, mc.host_id = v_uid, mp.payment_due_at, mp.paid_at,
    mp.status_changed_at, mc.host_id, mc.host_nickname, mc.match_type, mc.format,
    mc.starts_at, mc.ends_at, mc.court_id, mc.court_name, mc.court_district, mc.court_note,
    mc.fee_per_person, mc.capacity, mc.ntrp_min, mc.ntrp_max, mc.confirmed_count,
    mc.active_count, mc.match_state
  from public.match_participants mp
  join public.match_cards mc on mc.id = mp.match_id
  where mp.user_id = v_uid
    and (
      mp.status in ('PENDING', 'PAYMENT_PENDING', 'CONFIRMED')
      or mp.status_changed_at > now() - interval '7 days'
    )
  order by mc.starts_at;
end;
$$;

-- 내가 할 결과 일: 결과 입력(INPUT), 결과 확인(CONFIRM), 결과 수정 요청 응답(CORRECTION).
-- 매치 현황 상단의 '결과 입력 필요' 카드에 씁니다. deadline은 각각 입력·확인·응답 기한입니다.
create function public.list_my_result_tasks()
returns table (
  task text,
  match_id uuid,
  result_id uuid,
  dispute_id uuid,
  deadline timestamptz,
  match_type text,
  format text,
  starts_at timestamptz,
  ends_at timestamptz,
  court_name text,
  court_district text,
  fee_per_person integer,
  ntrp_min numeric,
  ntrp_max numeric,
  opponent_nicknames text[]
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
  select * from (
    select
      'INPUT'::text, mc.id, null::uuid, null::uuid, mc.ends_at + interval '3 days',
      mc.match_type, mc.format, mc.starts_at, mc.ends_at, mc.court_name, mc.court_district,
      mc.fee_per_person, mc.ntrp_min, mc.ntrp_max,
      (
        select array_agg(pp.nickname order by pp.nickname)
        from public.match_participants o
        join public.player_profiles pp on pp.user_id = o.user_id
        where o.match_id = mc.id and o.status = 'CONFIRMED' and o.user_id <> v_uid
      )
    from public.match_participants mp
    join public.match_cards mc on mc.id = mp.match_id
    where mp.user_id = v_uid
      and mp.status = 'CONFIRMED'
      and mc.match_type = 'RANKING'
      and mc.status = 'OPEN'
      and mc.ends_at <= now()
      and mc.ends_at > now() - interval '3 days'
      and mc.confirmed_count = mc.capacity
      and not exists (select 1 from public.match_results res where res.match_id = mc.id)

    union all

    select
      'CONFIRM'::text, mc.id, res.id, null::uuid, res.confirm_by,
      mc.match_type, mc.format, mc.starts_at, mc.ends_at, mc.court_name, mc.court_district,
      mc.fee_per_person, mc.ntrp_min, mc.ntrp_max,
      (
        select array_agg(pp.nickname order by pp.nickname)
        from public.player_profiles pp where pp.user_id = any (res.team_a)
      )
    from public.match_results res
    join public.match_cards mc on mc.id = res.match_id
    where res.status = 'PENDING_CONFIRMATION' and v_uid = any (res.team_b)

    union all

    select
      'CORRECTION'::text, mc.id, res.id, d.id, d.respond_by,
      mc.match_type, mc.format, mc.starts_at, mc.ends_at, mc.court_name, mc.court_district,
      mc.fee_per_person, mc.ntrp_min, mc.ntrp_max,
      (
        select array_agg(pp.nickname order by pp.nickname)
        from public.player_profiles pp where pp.user_id = any (res.team_b)
      )
    from public.match_result_disputes d
    join public.match_results res on res.id = d.result_id
    join public.match_cards mc on mc.id = res.match_id
    where d.status = 'AWAITING_SUBMITTER' and d.respondent_id = v_uid
  ) tasks
  order by 5;
end;
$$;

-- 결과 확인·이의 제기·수정 요청 화면에 쓰는 결과와 이의 내용.
-- 경기 참가자는 모든 상태를, 다른 사용자는 확정된 결과만 봅니다.
-- my_team은 보는 사람이 속한 팀('A' = 입력한 사람의 팀, 'B' = 상대 팀, 참가자가 아니면 null)입니다.
create function public.get_match_result(p_match_id uuid)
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
  left join public.match_result_disputes d on d.result_id = res.id
  where res.match_id = p_match_id
    and (res.status = 'CONFIRMED' or v_uid = any (res.team_a) or v_uid = any (res.team_b));
end;
$$;

-- 결과 입력·확인 화면의 "확인되면 +4P 받아요" 문구용 미리보기(저장하지 않음).
-- 결과가 있으면 그 팀 구성을, 없으면 단식은 나 대 상대, 복식은 나와 p_partner_id 대 나머지로 계산합니다.
create function public.preview_result_points(
  p_match_id uuid,
  p_my_team_won boolean,
  p_is_retired boolean default false,
  p_partner_id uuid default null
)
returns table (
  outcome text,
  base_points integer,
  upset_bonus integer,
  points integer,
  capped boolean,
  bonus_basis text,
  my_rank numeric,
  opponent_rank numeric,
  my_ntrp numeric,
  opponent_ntrp numeric
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := private.current_user_id();
  v_match public.matches;
  v_res public.match_results;
  v_players uuid[];
  v_my uuid[];
  v_opp uuid[];
  v_outcome text;
begin
  select * into v_match from public.matches m where m.id = p_match_id;
  if v_match.id is null or v_match.match_type <> 'RANKING' then
    raise exception '랭킹 매치가 아니에요.' using errcode = 'RL004';
  end if;
  if not exists (
    select 1 from public.match_participants mp
    where mp.match_id = p_match_id and mp.user_id = v_uid and mp.status = 'CONFIRMED'
  ) then
    raise exception '이 경기의 참가자만 볼 수 있어요.' using errcode = 'RL005';
  end if;

  select * into v_res from public.match_results res where res.match_id = p_match_id;
  if v_res.id is not null then
    if v_uid = any (v_res.team_a) then
      v_my := v_res.team_a;
      v_opp := v_res.team_b;
    else
      v_my := v_res.team_b;
      v_opp := v_res.team_a;
    end if;
  else
    select array_agg(mp.user_id) into v_players
    from public.match_participants mp
    where mp.match_id = p_match_id and mp.status = 'CONFIRMED';
    if v_match.format in ('DOUBLES', 'MIXED_DOUBLES') then
      if p_partner_id is null or not (p_partner_id = any (v_players)) or p_partner_id = v_uid then
        raise exception '같은 팀이었던 플레이어를 골라 주세요.' using errcode = 'RL006';
      end if;
      v_my := array[v_uid, p_partner_id];
    else
      v_my := array[v_uid];
    end if;
    select array_agg(x) into v_opp from unnest(v_players) as t(x) where not (x = any (v_my));
  end if;

  v_outcome := case
    when coalesce(p_is_retired, false) and p_my_team_won then 'RETIRE_WIN'
    when coalesce(p_is_retired, false) then 'RETIRE_LOSS'
    when p_my_team_won then 'WIN'
    else 'LOSS'
  end;

  return query
  select
    v_outcome, c.base_points, c.upset_bonus, c.points, c.capped, c.bonus_basis,
    c.my_rank, c.opponent_rank, c.my_ntrp, c.opponent_ntrp
  from private.calc_points(v_uid, v_my, v_opp, v_match.starts_at, v_outcome) c;
end;
$$;

-- 플레이어 랭킹. p_period는 'WEEK'(이번 주) 또는 'MONTH'(이번 달), p_offset 0은 이번 기간,
-- -1은 지난 기간(지난주 결과, 지난달 순위)입니다. 기간 안에 경기가 없는 사람은 나오지 않습니다.
-- points_rank는 포인트순, participation_rank는 참여순 순위입니다.
-- rank_change는 지난 기간 같은 시점의 포인트순 순위와 비교한 변동(양수면 올라감, 처음이면 null)입니다.
create function public.get_ranking(p_period text, p_offset integer default 0)
returns table (
  user_id uuid,
  nickname text,
  ntrp text,
  tennis_started_on date,
  points integer,
  wins integer,
  losses integer,
  matches integer,
  points_rank integer,
  participation_rank integer,
  rank_change integer,
  is_me boolean,
  period_start timestamptz,
  period_end timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := private.current_user_id();
begin
  if p_period is null or p_period not in ('WEEK', 'MONTH') then
    raise exception '기간은 WEEK 또는 MONTH로 골라 주세요.' using errcode = 'RL006';
  end if;
  if p_offset is null or p_offset > 0 or p_offset < -24 then
    raise exception '기간을 다시 골라 주세요.' using errcode = 'RL006';
  end if;
  perform private.settle_due_items();

  return query
  select
    r.user_id, pp.nickname, pp.ntrp, pp.tennis_started_on, r.points, r.wins, r.losses,
    r.matches, r.points_rank, r.participation_rank,
    r.previous_points_rank - r.points_rank,
    r.user_id = v_uid,
    r.period_start, r.period_end
  from private.ranking_with_change(p_period, p_offset) r
  join public.player_profiles pp on pp.user_id = r.user_id
  order by r.points_rank;
end;
$$;

-- 랭킹 변화 화면: 한 경기로 받은 포인트와 내역, 그 경기가 있는 주의 반영 전후 순위.
create function public.get_ranking_change(p_match_id uuid)
returns table (
  match_id uuid,
  outcome text,
  base_points integer,
  upset_bonus integer,
  points integer,
  capped boolean,
  bonus_basis text,
  opponent_rank_at_match numeric,
  opponent_ntrp_at_match numeric,
  opponent_nicknames text[],
  my_games integer[],
  opponent_games integer[],
  period_start timestamptz,
  period_end timestamptz,
  points_before integer,
  points_after integer,
  rank_before integer,
  rank_after integer,
  matches_in_period integer
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := private.current_user_id();
  v_rp public.ranking_points;
  v_start timestamptz;
  v_end timestamptz;
  v_as_of timestamptz;
begin
  perform private.settle_due_items();

  select * into v_rp from public.ranking_points rp
  where rp.match_id = p_match_id and rp.user_id = v_uid;
  if v_rp.id is null then
    raise exception '아직 랭킹에 반영되지 않은 경기예요.' using errcode = 'RL004';
  end if;

  select b.period_start, b.period_end into v_start, v_end
  from private.period_bounds('WEEK', v_rp.played_at) b;
  v_as_of := least(now(), v_end);

  return query
  select
    v_rp.match_id, v_rp.outcome, v_rp.base_points, v_rp.upset_bonus, v_rp.points, v_rp.capped,
    v_rp.bonus_basis, v_rp.opponent_rank_at_match, v_rp.opponent_ntrp_at_match,
    (
      select array_agg(op.nickname order by op.nickname)
      from public.player_profiles op where op.user_id = any (v_rp.opponent_ids)
    ),
    case when v_uid = any (res.team_a) then res.team_a_games else res.team_b_games end,
    case when v_uid = any (res.team_a) then res.team_b_games else res.team_a_games end,
    v_start, v_end,
    coalesce(sb.points, 0), coalesce(sa.points, 0),
    sb.points_rank, sa.points_rank, coalesce(sa.matches, 0)
  from (select 1) as one
  left join public.match_results res on res.id = v_rp.result_id
  left join private.standings(v_start, v_as_of, p_match_id) sb on sb.user_id = v_uid
  left join private.standings(v_start, v_as_of) sa on sa.user_id = v_uid;
end;
$$;

-- ===========================================================================
-- 체험용 활동 데이터
-- ===========================================================================

-- 한 사용자에게 체험용 활동을 만듭니다. 시드 플레이어(@seed.rallit.invalid 계정)가 있어야 합니다.
-- 받은 제안 1, 보낸 제안 3(응답 대기·거절됨·기한 만료), 끝난 경기(최근 함께 친 사람, 지난주·이번 주
-- 랭킹 기록), 결과 입력 필요 1, 내가 확인할 결과 1, 결과 수정 요청 1, 입금 대기 1, 수락 대기 2,
-- 확정된 다가오는 경기 1, 끝난 신청 3(거절됨·만료·취소함).
-- 받은 제안은 수락 대기 신청 1건과 시간이 겹쳐, 수락하면 그 신청이 자동 취소되는 것을 볼 수 있습니다.
-- 관리자가 기존 사용자에게 직접 만들 때: select private.create_demo_activity('<사용자 id>');
create function private.create_demo_activity(p_user_id uuid)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_me public.player_profiles;
  v_ntrp numeric;
  v_accepting uuid[];
  v_others uuid[];
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_week date := (date_trunc('week', now() at time zone 'Asia/Seoul'))::date;
  c_banpo uuid := 'c0000000-0000-4000-8000-000000000001';
  c_jangchung uuid := 'c0000000-0000-4000-8000-000000000002';
  c_mangwon uuid := 'c0000000-0000-4000-8000-000000000003';
  c_nanji uuid := 'c0000000-0000-4000-8000-000000000004';
  c_yangjae uuid := 'c0000000-0000-4000-8000-000000000005';
  c_olympic uuid := 'c0000000-0000-4000-8000-000000000006';
  v_m uuid;
  v_r uuid;
  v_start timestamptz;
  v_this_week_played boolean := false;
begin
  select * into v_me from public.player_profiles where user_id = p_user_id;
  if v_me.user_id is null then
    raise exception '프로필을 찾지 못했어요.' using errcode = 'RL004';
  end if;
  if exists (select 1 from public.demo_activity_runs d where d.user_id = p_user_id) then
    raise exception '이미 체험용 데이터를 만들었어요.' using errcode = 'RL007';
  end if;
  v_ntrp := coalesce(v_me.ntrp_value, 3.0);

  -- 실력이 비슷한 시드 플레이어부터 고릅니다. 사용자마다 조금씩 다른 사람이 나오게 섞습니다.
  select array_agg(pp.user_id order by abs(coalesce(pp.ntrp_value, 3.0) - v_ntrp) + random() * 0.6)
  into v_accepting
  from public.player_profiles pp
  join auth.users u on u.id = pp.user_id
  where u.email like '%@seed.rallit.invalid'
    and pp.onboarding_completed
    and pp.accepts_proposals
    and pp.user_id <> p_user_id;

  select array_agg(pp.user_id order by abs(coalesce(pp.ntrp_value, 3.0) - v_ntrp) + random() * 0.6)
  into v_others
  from public.player_profiles pp
  join auth.users u on u.id = pp.user_id
  where u.email like '%@seed.rallit.invalid'
    and pp.onboarding_completed
    and pp.user_id <> p_user_id
    and not (pp.user_id = any (coalesce(v_accepting[1:3], '{}')));

  if coalesce(cardinality(v_accepting), 0) < 3 or coalesce(cardinality(v_others), 0) < 19 then
    raise exception '체험용 플레이어가 아직 없어요. 관리자에게 시드 데이터를 넣어 달라고 해 주세요.'
      using errcode = 'RL004';
  end if;

  insert into public.demo_activity_runs (user_id) values (p_user_id);

  -- 1. 지난주 목요일 랭킹 경기: 승리 6:3 (상대 others[2]가 입력, 내가 확인)
  v_start := ((v_week - 4) + time '20:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_others[2], 'RANKING', 'SINGLES', v_start, v_start + interval '2 hours', c_mangwon,
    12000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, paid_at, status_changed_at)
  values (v_m, v_others[2], 'CONFIRMED', 'HOST', null, v_start - interval '3 days'),
         (v_m, p_user_id, 'CONFIRMED', 'APPLICATION', v_start - interval '2 days',
          v_start - interval '2 days');
  insert into public.match_results (match_id, submitted_by, team_a, team_b, team_a_games,
    team_b_games, winner_team, status, submitted_at, confirm_by, confirmed_at, confirmed_by)
  values (v_m, v_others[2], array[v_others[2]], array[p_user_id], array[3], array[6], 'B',
    'CONFIRMED', v_start + interval '3 hours', v_start + interval '51 hours',
    v_start + interval '5 hours', p_user_id)
  returning id into v_r;
  perform private.record_result_points(v_r, v_start + interval '5 hours');

  -- 2. 지난주 토요일 랭킹 경기: 패배 4:6
  v_start := ((v_week - 2) + time '07:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (p_user_id, 'RANKING', 'SINGLES', v_start, v_start + interval '2 hours', c_banpo,
    10000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, paid_at, status_changed_at)
  values (v_m, p_user_id, 'CONFIRMED', 'HOST', null, v_start - interval '4 days'),
         (v_m, v_others[3], 'CONFIRMED', 'APPLICATION', v_start - interval '3 days',
          v_start - interval '3 days');
  insert into public.match_results (match_id, submitted_by, team_a, team_b, team_a_games,
    team_b_games, winner_team, status, submitted_at, confirm_by, confirmed_at, confirmed_by)
  values (v_m, p_user_id, array[p_user_id], array[v_others[3]], array[4], array[6], 'B',
    'CONFIRMED', v_start + interval '3 hours', v_start + interval '51 hours',
    v_start + interval '6 hours', v_others[3])
  returning id into v_r;
  perform private.record_result_points(v_r, v_start + interval '6 hours');

  -- 3. 이번 주 랭킹 경기: 승리 6:2. 어제가 이번 주면 어제 19시, 오늘이 월요일이면 오늘 아침(지났을 때만)
  if v_today - 1 >= v_week then
    v_start := ((v_today - 1) + time '19:00') at time zone 'Asia/Seoul';
  else
    v_start := (v_today + time '07:00') at time zone 'Asia/Seoul';
  end if;
  if v_start + interval '3 hours' <= now() then
    insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
      fee_per_person, capacity, ntrp_min, ntrp_max)
    values (v_others[4], 'RANKING', 'SINGLES', v_start, v_start + interval '2 hours', c_nanji,
      12000, 2, v_ntrp, v_ntrp)
    returning id into v_m;
    insert into public.match_participants (match_id, user_id, status, source, paid_at, status_changed_at)
    values (v_m, v_others[4], 'CONFIRMED', 'HOST', null, v_start - interval '3 days'),
           (v_m, p_user_id, 'CONFIRMED', 'PROPOSAL', v_start - interval '2 days',
            v_start - interval '2 days');
    insert into public.match_results (match_id, submitted_by, team_a, team_b, team_a_games,
      team_b_games, winner_team, status, submitted_at, confirm_by, confirmed_at, confirmed_by)
    values (v_m, p_user_id, array[p_user_id], array[v_others[4]], array[6], array[2], 'A',
      'CONFIRMED', v_start + interval '2 hours 20 minutes', v_start + interval '50 hours',
      v_start + interval '2 hours 50 minutes', v_others[4])
    returning id into v_r;
    perform private.record_result_points(v_r, v_start + interval '2 hours 50 minutes');
    v_this_week_played := true;
  end if;

  -- 4. 결과 입력이 필요한 경기: 어제 10시 랭킹 단식(결과 없음, 3일 안)
  v_start := ((v_today - 1) + time '10:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_others[5], 'RANKING', 'SINGLES', v_start, v_start + interval '2 hours', c_mangwon,
    12000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, paid_at, status_changed_at)
  values (v_m, v_others[5], 'CONFIRMED', 'HOST', null, v_start - interval '3 days'),
         (v_m, p_user_id, 'CONFIRMED', 'APPLICATION', v_start - interval '2 days',
          v_start - interval '2 days');

  -- 5. 내가 확인할 결과: 그저께 19시 랭킹 단식, 상대가 6:4로 입력(47시간 남음)
  v_start := ((v_today - 2) + time '19:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_others[6], 'RANKING', 'SINGLES', v_start, v_start + interval '2 hours', c_mangwon,
    12000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, paid_at, status_changed_at)
  values (v_m, v_others[6], 'CONFIRMED', 'HOST', null, v_start - interval '3 days'),
         (v_m, p_user_id, 'CONFIRMED', 'APPLICATION', v_start - interval '2 days',
          v_start - interval '2 days');
  insert into public.match_results (match_id, submitted_by, team_a, team_b, team_a_games,
    team_b_games, winner_team, status, submitted_at, confirm_by)
  values (v_m, v_others[6], array[v_others[6]], array[p_user_id], array[6], array[4], 'A',
    'PENDING_CONFIRMATION', now() - interval '1 hour', now() + interval '47 hours');

  -- 6. 결과 수정 요청: 그저께 10시 랭킹 단식, 내가 6:4 승리로 입력했는데 상대가 4:6으로 수정 요청
  v_start := ((v_today - 2) + time '10:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (p_user_id, 'RANKING', 'SINGLES', v_start, v_start + interval '2 hours', c_mangwon,
    12000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, paid_at, status_changed_at)
  values (v_m, p_user_id, 'CONFIRMED', 'HOST', null, v_start - interval '3 days'),
         (v_m, v_others[7], 'CONFIRMED', 'APPLICATION', v_start - interval '2 days',
          v_start - interval '2 days');
  insert into public.match_results (match_id, submitted_by, team_a, team_b, team_a_games,
    team_b_games, winner_team, status, submitted_at, confirm_by)
  values (v_m, p_user_id, array[p_user_id], array[v_others[7]], array[6], array[4], 'A',
    'DISPUTED', now() - interval '3 hours', now() + interval '45 hours')
  returning id into v_r;
  insert into public.match_result_disputes (result_id, raised_by, respondent_id, reason, detail,
    proposed_team_a_games, proposed_team_b_games, proposed_winner_team, status, respond_by,
    created_at)
  values (v_r, v_others[7], p_user_id, 'SCORE_MISMATCH', '제가 6게임, 상대가 4게임 땄어요',
    array[4], array[6], 'B', 'AWAITING_SUBMITTER', now() + interval '47 hours',
    now() - interval '1 hour');

  -- 7. 끝난 일반 복식(4일 전 13시): 최근 함께 친 사람과 참여 기록
  v_start := ((v_today - 4) + time '13:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_others[17], 'GENERAL', 'DOUBLES', v_start, v_start + interval '2 hours', c_olympic,
    8000, 4, v_ntrp - 0.5, v_ntrp + 0.5)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, paid_at, status_changed_at)
  values (v_m, v_others[17], 'CONFIRMED', 'HOST', null, v_start - interval '5 days'),
         (v_m, v_others[18], 'CONFIRMED', 'APPLICATION', v_start - interval '4 days',
          v_start - interval '4 days'),
         (v_m, v_others[19], 'CONFIRMED', 'APPLICATION', v_start - interval '4 days',
          v_start - interval '4 days'),
         (v_m, p_user_id, 'CONFIRMED', 'APPLICATION', v_start - interval '3 days',
          v_start - interval '3 days');

  -- 8. 입금 대기: 모레 10시 랭킹 단식(반포)
  v_start := ((v_today + 2) + time '10:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_others[8], 'RANKING', 'SINGLES', v_start, v_start + interval '2 hours', c_banpo,
    10000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, payment_due_at,
    status_changed_at)
  values (v_m, v_others[8], 'CONFIRMED', 'HOST', null, now() - interval '2 days'),
         (v_m, p_user_id, 'PAYMENT_PENDING', 'APPLICATION',
          least(now() + interval '24 hours', v_start - interval '1 hour'), now() - interval '1 hour');

  -- 9. 수락 대기 1: 3일 뒤 10~12시 일반 복식(장충, 3/4). 받은 제안과 시간이 겹칩니다.
  v_start := ((v_today + 3) + time '10:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_others[9], 'GENERAL', 'DOUBLES', v_start, v_start + interval '2 hours', c_jangchung,
    12000, 4, 2.5, null)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, paid_at, status_changed_at)
  values (v_m, v_others[9], 'CONFIRMED', 'HOST', null, now() - interval '3 days'),
         (v_m, v_others[10], 'CONFIRMED', 'APPLICATION', now() - interval '2 days',
          now() - interval '2 days'),
         (v_m, v_others[11], 'CONFIRMED', 'APPLICATION', now() - interval '2 days',
          now() - interval '2 days'),
         (v_m, p_user_id, 'PENDING', 'APPLICATION', null, now() - interval '5 hours');

  -- 10. 수락 대기 2: 4일 뒤 19시 일반 단식(망원, 1/2)
  v_start := ((v_today + 4) + time '19:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_others[12], 'GENERAL', 'SINGLES', v_start, v_start + interval '2 hours', c_mangwon,
    10000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, status_changed_at)
  values (v_m, v_others[12], 'CONFIRMED', 'HOST', now() - interval '2 days'),
         (v_m, p_user_id, 'PENDING', 'APPLICATION', now() - interval '3 hours');

  -- 11. 확정된 다가오는 경기: 6일 뒤 20시 일반 단식(양재, 2/2)
  v_start := ((v_today + 6) + time '20:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_others[13], 'GENERAL', 'SINGLES', v_start, v_start + interval '2 hours', c_yangjae,
    10000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, paid_at, status_changed_at)
  values (v_m, v_others[13], 'CONFIRMED', 'HOST', null, now() - interval '2 days'),
         (v_m, p_user_id, 'CONFIRMED', 'APPLICATION', now() - interval '1 day',
          now() - interval '1 day');

  -- 12. 끝난 신청(7일 동안 보임): 거절됨(3일 전 경기), 만료(4일 전 경기), 취소함(5일 전 경기)
  v_start := ((v_today - 3) + time '20:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_others[14], 'GENERAL', 'SINGLES', v_start, v_start + interval '2 hours', c_yangjae,
    10000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, status_changed_at)
  values (v_m, v_others[14], 'CONFIRMED', 'HOST', v_start - interval '4 days'),
         (v_m, p_user_id, 'REJECTED', 'APPLICATION', v_start - interval '1 day');

  v_start := ((v_today - 4) + time '19:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_others[15], 'GENERAL', 'SINGLES', v_start, v_start + interval '2 hours', c_mangwon,
    10000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, status_changed_at)
  values (v_m, v_others[15], 'CONFIRMED', 'HOST', v_start - interval '4 days'),
         (v_m, p_user_id, 'EXPIRED', 'APPLICATION', v_start);

  v_start := ((v_today - 5) + time '09:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_others[16], 'GENERAL', 'SINGLES', v_start, v_start + interval '2 hours', c_banpo,
    10000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, status_changed_at)
  values (v_m, v_others[16], 'CONFIRMED', 'HOST', v_start - interval '4 days'),
         (v_m, p_user_id, 'CANCELED', 'APPLICATION', v_start - interval '6 hours');

  -- 13. 받은 제안: others[1]이 3일 뒤 10~12시 랭킹 단식을 새로 입력해 제안(반포, 10,000원)
  v_start := ((v_today + 3) + time '10:00') at time zone 'Asia/Seoul';
  insert into public.match_proposals (sender_id, receiver_id, mode, match_type, format,
    starts_at, ends_at, court_id, court_note, fee_per_person, ntrp_min, ntrp_max, message,
    respond_by, created_at)
  select v_others[1], p_user_id, 'NEW_MATCH', 'RANKING', 'SINGLES', v_start,
    v_start + interval '2 hours', c_banpo, '3번 코트', 10000,
    least(pp.ntrp_value, v_ntrp), greatest(pp.ntrp_value, v_ntrp), '캔볼 포함입니다',
    least(now() + interval '23 hours', v_start - interval '1 hour'), now() - interval '1 hour'
  from public.player_profiles pp where pp.user_id = v_others[1];

  -- 14. 보낸 제안 3: 응답 대기, 거절됨, 기한 만료
  v_start := ((v_today + 5) + time '19:00') at time zone 'Asia/Seoul';
  insert into public.match_proposals (sender_id, receiver_id, mode, match_type, format,
    starts_at, ends_at, court_id, fee_per_person, ntrp_min, ntrp_max, message, respond_by,
    created_at)
  values (p_user_id, v_accepting[1], 'NEW_MATCH', 'GENERAL', 'SINGLES', v_start,
    v_start + interval '2 hours', c_mangwon, 10000, v_ntrp, v_ntrp, '시간 맞으면 같이 쳐요',
    now() + interval '22 hours', now() - interval '2 hours');

  v_start := ((v_today + 1) + time '10:00') at time zone 'Asia/Seoul';
  insert into public.match_proposals (sender_id, receiver_id, mode, match_type, format,
    starts_at, ends_at, court_id, fee_per_person, ntrp_min, ntrp_max, message, status,
    respond_by, responded_at, created_at)
  values (p_user_id, v_accepting[2], 'NEW_MATCH', 'GENERAL', 'SINGLES', v_start,
    v_start + interval '2 hours', c_banpo, 10000, v_ntrp, v_ntrp, '가볍게 한 게임 해요',
    'REJECTED', now() - interval '1 day', now() - interval '30 hours', now() - interval '2 days');

  v_start := ((v_today - 1) + time '20:00') at time zone 'Asia/Seoul';
  insert into public.match_proposals (sender_id, receiver_id, mode, match_type, format,
    starts_at, ends_at, court_id, fee_per_person, ntrp_min, ntrp_max, message, status,
    respond_by, responded_at, created_at)
  values (p_user_id, v_accepting[3], 'NEW_MATCH', 'RALLY', 'RALLY', v_start,
    v_start + interval '2 hours', c_nanji, 8000, v_ntrp, v_ntrp, '랠리 연습 같이 해요',
    'EXPIRED', now() - interval '2 days', now() - interval '2 days', now() - interval '3 days');

  -- 끝난 일반 매치의 참여 기록을 바로 남깁니다.
  perform private.settle_due_items();

  return jsonb_build_object(
    'received_proposals', 1,
    'sent_proposals', 3,
    'this_week_ranking_match', v_this_week_played,
    'result_input', 1,
    'result_confirm', 1,
    'result_correction', 1,
    'payment_pending', 1,
    'pending_applications', 2
  );
end;
$$;

-- 화면의 '체험용 데이터 채우기' 버튼. 로그인한 본인에게만, 한 번만 만듭니다.
create function public.create_my_demo_activity()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
begin
  if not exists (
    select 1 from public.player_profiles pp
    where pp.user_id = v_uid and pp.onboarding_completed
  ) then
    raise exception '온보딩을 마친 뒤에 만들 수 있어요.' using errcode = 'RL004';
  end if;
  perform private.settle_due_items();
  return private.create_demo_activity(v_uid);
end;
$$;

-- ===========================================================================
-- 실행 권한
-- private 함수는 아무에게도 주지 않습니다(스키마 사용 권한도 없음).
-- public 함수는 로그인한 사용자(authenticated)만 실행합니다.
-- ===========================================================================
revoke execute on all functions in schema private from public, anon, authenticated;

revoke execute on function public.save_player_profile(text[], text[], text[], boolean) from public, anon;
revoke execute on function public.send_match_proposal(uuid, uuid, timestamptz, timestamptz, uuid, text, text, integer, boolean, text) from public, anon;
revoke execute on function public.accept_match_proposal(uuid) from public, anon;
revoke execute on function public.reject_match_proposal(uuid) from public, anon;
revoke execute on function public.hide_match_proposal(uuid) from public, anon;
revoke execute on function public.apply_to_match(uuid) from public, anon;
revoke execute on function public.cancel_match_application(uuid) from public, anon;
revoke execute on function public.pay_match_fee(uuid) from public, anon;
revoke execute on function public.submit_match_result(uuid, integer[], integer[], boolean, boolean, uuid) from public, anon;
revoke execute on function public.confirm_match_result(uuid) from public, anon;
revoke execute on function public.dispute_match_result(uuid, text, text, text, integer[], integer[]) from public, anon;
revoke execute on function public.respond_to_result_correction(uuid, boolean) from public, anon;
revoke execute on function public.list_my_proposals() from public, anon;
revoke execute on function public.list_proposal_players() from public, anon;
revoke execute on function public.list_recent_partners() from public, anon;
revoke execute on function public.get_player_stats(uuid) from public, anon;
revoke execute on function public.get_player_recent_matches(uuid, integer) from public, anon;
revoke execute on function public.list_my_matches() from public, anon;
revoke execute on function public.list_my_result_tasks() from public, anon;
revoke execute on function public.get_match_result(uuid) from public, anon;
revoke execute on function public.preview_result_points(uuid, boolean, boolean, uuid) from public, anon;
revoke execute on function public.get_ranking(text, integer) from public, anon;
revoke execute on function public.get_ranking_change(uuid) from public, anon;
revoke execute on function public.create_my_demo_activity() from public, anon;

grant execute on function public.save_player_profile(text[], text[], text[], boolean) to authenticated;
grant execute on function public.send_match_proposal(uuid, uuid, timestamptz, timestamptz, uuid, text, text, integer, boolean, text) to authenticated;
grant execute on function public.accept_match_proposal(uuid) to authenticated;
grant execute on function public.reject_match_proposal(uuid) to authenticated;
grant execute on function public.hide_match_proposal(uuid) to authenticated;
grant execute on function public.apply_to_match(uuid) to authenticated;
grant execute on function public.cancel_match_application(uuid) to authenticated;
grant execute on function public.pay_match_fee(uuid) to authenticated;
grant execute on function public.submit_match_result(uuid, integer[], integer[], boolean, boolean, uuid) to authenticated;
grant execute on function public.confirm_match_result(uuid) to authenticated;
grant execute on function public.dispute_match_result(uuid, text, text, text, integer[], integer[]) to authenticated;
grant execute on function public.respond_to_result_correction(uuid, boolean) to authenticated;
grant execute on function public.list_my_proposals() to authenticated;
grant execute on function public.list_proposal_players() to authenticated;
grant execute on function public.list_recent_partners() to authenticated;
grant execute on function public.get_player_stats(uuid) to authenticated;
grant execute on function public.get_player_recent_matches(uuid, integer) to authenticated;
grant execute on function public.list_my_matches() to authenticated;
grant execute on function public.list_my_result_tasks() to authenticated;
grant execute on function public.get_match_result(uuid) to authenticated;
grant execute on function public.preview_result_points(uuid, boolean, boolean, uuid) to authenticated;
grant execute on function public.get_ranking(text, integer) to authenticated;
grant execute on function public.get_ranking_change(uuid) to authenticated;
grant execute on function public.create_my_demo_activity() to authenticated;
