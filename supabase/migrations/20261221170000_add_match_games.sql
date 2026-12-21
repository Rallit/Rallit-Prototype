-- 경기 결과를 게임 목록으로 기록합니다(MCH-05, 2026-12-18 회의 결정).
--
-- 1. 결과는 게임 목록입니다. 한 게임은 이긴 쪽 플레이어(1~2명), 진 쪽 플레이어(1~2명),
--    스코어(선택)로 이루어집니다. 매치의 확정 참가자 누구나 경기 시작부터 경기가 끝나고 72시간까지
--    게임을 추가, 수정, 삭제할 수 있습니다. 삭제는 deleted_at만 채우고 행은 남깁니다.
-- 2. 72시간이 지나면 자동으로 확정합니다. pg_cron 작업 rallit-confirm-match-games(10분마다)와
--    결과 화면을 읽을 때 확정합니다. 조기 확정은 없습니다.
-- 3. 확정되면 랭킹 매치만 포인트를 남깁니다. 한 사람의 매치 결과는 그 사람이 뛴 게임의 승패 수로
--    정합니다: 이긴 게임이 많으면 승 4P, 같으면 무 2P, 적으면 패 1P, 뛴 게임이 없으면 참가 1P,
--    기권·노쇼로 고른 사람은 -3P(게임을 뛰었으면 RETIRE_LOSS, 아니면 NO_SHOW). 보너스와 상한은 없습니다.
--    게임과 기권·노쇼가 하나도 없는 매치는 포인트를 남기지 않습니다(경기가 열렸는지 알 수 없음).
--    일반 매치는 게임을 기록만 하고 포인트는 남기지 않습니다(참여 기록은 settle_due_items가 남김).
-- 4. 경기가 끝나면 실제 사용자 참가자에게 결과 기록 요청 알림(RESULT_REQUESTED)을, 확정되면
--    확정 알림(RESULT_CONFIRMED)을 보냅니다. 시드 플레이어에게는 보내지 않습니다(private.notify).
-- 5. 옛 결과 모델(match_results, 결과 확인·이의 제기·수정 요청)은 이미 쌓인 행만 그대로 둡니다.
--    옛 결과가 있는 매치는 게임을 받지 않고 결과 화면에서 세트별 게임으로 읽기만 합니다.
--    옛 결과를 새로 만드는 공개 함수(submit_match_result 등)는 오류를 돌려줍니다.
-- 6. 봇과 자동 갱신: bot_submit_result와 seed_fill_past가 게임 목록을 남깁니다.
--    시드 플레이어끼리의 지난 경기는 랭킹이 비지 않게 기록하고 1~10시간 뒤 확정합니다.
--
-- 오류 코드: RL003 기록 기간이 지남, RL004 지금 상태에서 할 수 없음(다른 참가자가 먼저 고침 포함),
--           RL005 권한 없음, RL006 입력값 오류.
-- 끄는 방법(자동 확정): select cron.unschedule('rallit-confirm-match-games');

-- ===========================================================================
-- 1. 테이블
-- ===========================================================================

create table public.match_games (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  winner_ids uuid[] not null,
  loser_ids uuid[] not null,
  winner_score smallint,
  loser_score smallint,
  created_by uuid references public.player_profiles (user_id) on delete set null,
  updated_by uuid references public.player_profiles (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by uuid references public.player_profiles (user_id) on delete set null,
  constraint match_games_sides_check check (
    cardinality(winner_ids) between 1 and 2
    and cardinality(loser_ids) between 1 and 2
    and not (winner_ids && loser_ids)
  ),
  constraint match_games_score_check check (
    (winner_score is null or winner_score between 0 and 99)
    and (loser_score is null or loser_score between 0 and 99)
    and (winner_score is null or loser_score is null or winner_score > loser_score)
  )
);

create index match_games_match_id_idx
  on public.match_games (match_id, created_at)
  where deleted_at is null;

create table public.match_game_states (
  match_id uuid primary key references public.matches (id) on delete cascade,
  -- 기권·노쇼로 고른 참가자. 확정할 때 -3P를 받습니다(랭킹 매치만).
  forfeit_ids uuid[] not null default '{}',
  forfeit_updated_by uuid references public.player_profiles (user_id) on delete set null,
  forfeit_updated_at timestamptz,
  -- 결과 기록 요청 알림을 보낸 시각
  requested_at timestamptz,
  -- 결과가 확정된 시각(경기 종료 72시간 뒤, 시드끼리 경기는 더 일찍)
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index match_game_states_unconfirmed_idx
  on public.match_game_states (match_id)
  where confirmed_at is null;

comment on table public.match_games is
  '경기 결과의 게임 목록. 확정 참가자 누구나 경기 종료 72시간까지 고칠 수 있고, 삭제는 deleted_at으로 숨깁니다. 쓰기는 add_match_game 등 함수로만 합니다.';
comment on table public.match_game_states is
  '매치별 결과 기록 상태(기권·노쇼 참가자, 기록 요청 알림, 확정 시각). 쓰기는 함수로만 합니다.';

alter table public.match_games enable row level security;
alter table public.match_game_states enable row level security;

create policy "참가자 조회, 확정된 게임은 누구나 조회"
  on public.match_games for select
  to authenticated
  using (
    deleted_at is null
    and (
      exists (
        select 1 from public.match_participants mp
        where mp.match_id = match_games.match_id
          and mp.user_id = (select auth.uid())
          and mp.status = 'CONFIRMED'
      )
      or exists (
        select 1 from public.match_game_states s
        where s.match_id = match_games.match_id and s.confirmed_at is not null
      )
    )
  );

create policy "참가자 조회, 확정된 상태는 누구나 조회"
  on public.match_game_states for select
  to authenticated
  using (
    confirmed_at is not null
    or exists (
      select 1 from public.match_participants mp
      where mp.match_id = match_game_states.match_id
        and mp.user_id = (select auth.uid())
        and mp.status = 'CONFIRMED'
    )
  );

revoke all on public.match_games, public.match_game_states from anon, authenticated;
grant select on public.match_games, public.match_game_states to authenticated;

-- 무승부(DRAW)를 랭킹 포인트 결과에 더합니다.
alter table public.ranking_points drop constraint if exists ranking_points_outcome_check;
alter table public.ranking_points add constraint ranking_points_outcome_check
  check (outcome in (
    'WIN', 'LOSS', 'DRAW', 'RETIRE_WIN', 'RETIRE_LOSS', 'NO_SHOW', 'PARTICIPATION'
  ));

-- ===========================================================================
-- 2. 점수 계산
-- ===========================================================================

-- 승 4, 무 2, 패 1, 참가 1, 기권·노쇼 -3. 보너스와 같은 상대 상한은 없습니다(2026-12-18 회의).
-- 옛 결과(record_result_points)와 미리보기(preview_result_points)도 이 함수를 씁니다.
-- 순위 칸(my_rank, opponent_rank)은 보너스에만 쓰던 값이라 비웁니다.
create or replace function private.calc_points(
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
begin
  base_points := case p_outcome
    when 'WIN' then 4
    when 'RETIRE_WIN' then 4
    when 'DRAW' then 2
    when 'LOSS' then 1
    when 'PARTICIPATION' then 1
    when 'RETIRE_LOSS' then -3
    when 'NO_SHOW' then -3
    else 0
  end;
  upset_bonus := 0;
  capped := false;
  points := base_points;
  bonus_basis := null;
  my_rank := null;
  opponent_rank := null;

  select avg(coalesce(pp.ntrp_value, 3.0)) into my_ntrp
  from public.player_profiles pp where pp.user_id = any (p_my_team);
  select avg(coalesce(pp.ntrp_value, 3.0)) into opponent_ntrp
  from public.player_profiles pp where pp.user_id = any (p_opp_team);

  return next;
end;
$$;

-- 확정된 랭킹 매치의 게임 목록으로 참가자마다 포인트 한 행을 남깁니다. 남긴 행 수를 돌려줍니다.
-- 이미 포인트가 있는 참가자는 건너뜁니다(같은 매치를 두 번 확정해도 한 번만 기록).
create function private.record_game_points(
  p_match_id uuid,
  p_recorded_at timestamptz default now()
)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_match public.matches;
  v_forfeits uuid[];
  v_players uuid[];
  v_uid uuid;
  v_wins integer;
  v_losses integer;
  v_opp uuid[];
  v_outcome text;
  c record;
  v_count integer := 0;
begin
  select * into v_match from public.matches m where m.id = p_match_id;
  if v_match.id is null or v_match.match_type <> 'RANKING' or v_match.status <> 'OPEN' then
    return 0;
  end if;

  select s.forfeit_ids into v_forfeits
  from public.match_game_states s where s.match_id = p_match_id;
  v_forfeits := coalesce(v_forfeits, '{}');

  select array_agg(mp.user_id order by mp.user_id) into v_players
  from public.match_participants mp
  where mp.match_id = p_match_id and mp.status = 'CONFIRMED';
  if coalesce(cardinality(v_players), 0) < 2 then
    return 0;
  end if;

  if cardinality(v_forfeits) = 0 and not exists (
    select 1 from public.match_games g where g.match_id = p_match_id and g.deleted_at is null
  ) then
    return 0;
  end if;

  foreach v_uid in array v_players loop
    select
      count(*) filter (where v_uid = any (g.winner_ids)),
      count(*) filter (where v_uid = any (g.loser_ids))
    into v_wins, v_losses
    from public.match_games g
    where g.match_id = p_match_id and g.deleted_at is null;

    -- 상대는 내가 뛴 게임의 반대쪽 플레이어 전부입니다.
    select coalesce(array_agg(distinct t.o order by t.o), '{}') into v_opp
    from public.match_games g
    cross join lateral unnest(
      case
        when v_uid = any (g.winner_ids) then g.loser_ids
        when v_uid = any (g.loser_ids) then g.winner_ids
        else '{}'::uuid[]
      end
    ) as t(o)
    where g.match_id = p_match_id and g.deleted_at is null;

    -- 단식에서 게임을 뛰지 않았으면(노쇼 등) 남은 참가자가 상대입니다.
    if cardinality(v_opp) = 0 and v_match.format = 'SINGLES' then
      select coalesce(array_agg(x order by x), '{}') into v_opp
      from unnest(v_players) as t(x) where x <> v_uid;
    end if;

    v_outcome := case
      when v_uid = any (v_forfeits) then
        case when v_wins + v_losses > 0 then 'RETIRE_LOSS' else 'NO_SHOW' end
      when v_wins > v_losses then 'WIN'
      when v_wins < v_losses then 'LOSS'
      when v_wins > 0 then 'DRAW'
      else 'PARTICIPATION'
    end;

    select * into c
    from private.calc_points(v_uid, array[v_uid], v_opp, v_match.starts_at, v_outcome);

    insert into public.ranking_points (
      user_id, match_id, result_id, played_at, season_month, outcome,
      base_points, upset_bonus, points, capped, opponent_ids, bonus_basis,
      my_rank_at_match, opponent_rank_at_match, my_ntrp_at_match, opponent_ntrp_at_match,
      recorded_at
    )
    values (
      v_uid, p_match_id, null, v_match.starts_at,
      (date_trunc('month', v_match.starts_at at time zone 'Asia/Seoul'))::date, v_outcome,
      c.base_points, c.upset_bonus, c.points, c.capped, v_opp, c.bonus_basis,
      c.my_rank, c.opponent_rank, c.my_ntrp, c.opponent_ntrp,
      p_recorded_at
    )
    on conflict (user_id, match_id) do nothing;
    if found then
      v_count := v_count + 1;
    end if;
  end loop;

  return v_count;
end;
$$;

-- ===========================================================================
-- 3. 기록 상태와 검사
-- ===========================================================================

-- 매치의 기록 상태 행을 만들고(없으면) 잠가서 돌려줍니다.
-- 게임 쓰기와 확정이 한 매치에서 겹치지 않게 모든 쓰기가 이 행을 먼저 잠급니다.
create function private.lock_game_state(p_match_id uuid)
returns public.match_game_states
language plpgsql
set search_path = ''
as $$
declare
  v_state public.match_game_states;
begin
  insert into public.match_game_states (match_id) values (p_match_id)
  on conflict (match_id) do nothing;
  select * into v_state from public.match_game_states s where s.match_id = p_match_id for update;
  return v_state;
end;
$$;

-- 게임을 쓸 수 있는지 검사하고 매치 행을 돌려줍니다. 기록 상태 행을 잠급니다.
create function private.check_game_edit(p_user_id uuid, p_match_id uuid, p_at timestamptz)
returns public.matches
language plpgsql
set search_path = ''
as $$
declare
  v_match public.matches;
  v_state public.match_game_states;
begin
  select * into v_match from public.matches m where m.id = p_match_id;
  if v_match.id is null or v_match.status <> 'OPEN' then
    raise exception '매치를 찾지 못했어요.' using errcode = 'RL004';
  end if;
  if v_match.match_type not in ('GENERAL', 'RANKING') then
    raise exception '랠리 매치는 결과를 기록하지 않아요.' using errcode = 'RL004';
  end if;
  if not exists (
    select 1 from public.match_participants mp
    where mp.match_id = p_match_id and mp.user_id = p_user_id and mp.status = 'CONFIRMED'
  ) then
    raise exception '이 경기의 참가자만 결과를 기록할 수 있어요.' using errcode = 'RL005';
  end if;
  if exists (select 1 from public.match_results res where res.match_id = p_match_id) then
    raise exception '이 경기 결과는 이전 방식으로 기록돼 있어 고칠 수 없어요.' using errcode = 'RL004';
  end if;
  if p_at < v_match.starts_at then
    raise exception '경기가 시작된 뒤에 기록할 수 있어요.' using errcode = 'RL004';
  end if;

  select * into v_state from private.lock_game_state(p_match_id);
  if v_state.confirmed_at is not null or p_at >= v_match.ends_at + interval '72 hours' then
    raise exception '결과가 확정돼 더 고칠 수 없어요.' using errcode = 'RL003';
  end if;
  return v_match;
end;
$$;

-- 게임의 양쪽 플레이어와 스코어를 검사합니다.
create function private.check_game_sides(
  p_match public.matches,
  p_winner_ids uuid[],
  p_loser_ids uuid[],
  p_winner_score integer,
  p_loser_score integer
)
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_max integer := case when p_match.format = 'SINGLES' then 1 else 2 end;
begin
  if coalesce(cardinality(p_winner_ids), 0) = 0 or coalesce(cardinality(p_loser_ids), 0) = 0 then
    raise exception '이긴 쪽과 진 쪽 플레이어를 한 명 이상 골라 주세요.' using errcode = 'RL006';
  end if;
  if cardinality(p_winner_ids) > v_max or cardinality(p_loser_ids) > v_max then
    if v_max = 1 then
      raise exception '단식은 한쪽에 한 명만 고를 수 있어요.' using errcode = 'RL006';
    end if;
    raise exception '한쪽에 두 명까지 고를 수 있어요.' using errcode = 'RL006';
  end if;
  if (select count(distinct x) from unnest(p_winner_ids || p_loser_ids) as t(x))
    <> cardinality(p_winner_ids) + cardinality(p_loser_ids)
    or array_position(p_winner_ids || p_loser_ids, null) is not null then
    raise exception '같은 플레이어를 두 번 고를 수 없어요.' using errcode = 'RL006';
  end if;
  if exists (
    select 1 from unnest(p_winner_ids || p_loser_ids) as t(x)
    where not exists (
      select 1 from public.match_participants mp
      where mp.match_id = p_match.id and mp.user_id = t.x and mp.status = 'CONFIRMED'
    )
  ) then
    raise exception '이 경기 참가자만 고를 수 있어요.' using errcode = 'RL006';
  end if;
  if (p_winner_score is not null and (p_winner_score < 0 or p_winner_score > 99))
    or (p_loser_score is not null and (p_loser_score < 0 or p_loser_score > 99)) then
    raise exception '스코어는 0~99 사이 숫자로 입력해 주세요.' using errcode = 'RL006';
  end if;
  if p_winner_score is not null and p_loser_score is not null and p_winner_score <= p_loser_score then
    raise exception '이긴 쪽 스코어가 진 쪽보다 커야 해요.' using errcode = 'RL006';
  end if;
end;
$$;

-- ===========================================================================
-- 4. 확정과 알림
-- ===========================================================================

-- 확정 알림 본문. 랭킹 매치는 받은 포인트를 알려 줍니다.
create function private.result_confirmed_body(p_match_type text, p_outcome text, p_points integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_match_type <> 'RANKING' or p_outcome is null then '게임 기록을 확인해 보세요.'
    when p_outcome in ('NO_SHOW', 'RETIRE_LOSS') then
      format('기권·노쇼로 랭킹 포인트 %sP가 빠졌어요.', abs(p_points))
    else format(
      '%s로 랭킹 포인트 %sP를 받았어요.',
      case p_outcome
        when 'WIN' then '승리'
        when 'RETIRE_WIN' then '승리'
        when 'DRAW' then '무승부'
        when 'LOSS' then '패배'
        else '참가'
      end,
      p_points
    )
  end;
$$;

-- 매치 결과를 확정합니다. 기록 기간(경기 종료 72시간)이 지났을 때만 확정하고, 확정했으면 true입니다.
-- 확정 시각은 기록 기간이 끝난 시각으로 남겨, 늦게 처리돼도 포인트 기록 시각이 같습니다.
create function private.confirm_match_games(p_match_id uuid, p_now timestamptz default now())
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_match public.matches;
  v_state public.match_game_states;
  v_confirmed timestamptz;
  r record;
begin
  select * into v_match from public.matches m where m.id = p_match_id;
  if v_match.id is null
    or v_match.match_type not in ('GENERAL', 'RANKING')
    or v_match.ends_at + interval '72 hours' > p_now
    or exists (select 1 from public.match_results res where res.match_id = p_match_id)
    or exists (
      select 1 from public.match_game_states s
      where s.match_id = p_match_id and s.confirmed_at is not null
    ) then
    return false;
  end if;

  select * into v_state from private.lock_game_state(p_match_id);
  if v_state.confirmed_at is not null then
    return false;
  end if;

  v_confirmed := v_match.ends_at + interval '72 hours';
  update public.match_game_states
  set confirmed_at = v_confirmed, updated_at = p_now
  where match_id = p_match_id;

  if v_match.status <> 'OPEN' then
    return true;
  end if;
  if cardinality(v_state.forfeit_ids) = 0 and not exists (
    select 1 from public.match_games g where g.match_id = p_match_id and g.deleted_at is null
  ) then
    return true;
  end if;

  if v_match.match_type = 'RANKING' then
    perform private.record_game_points(p_match_id, v_confirmed);
  end if;

  for r in
    select mp.user_id, rp.outcome, rp.points
    from public.match_participants mp
    left join public.ranking_points rp on rp.match_id = p_match_id and rp.user_id = mp.user_id
    where mp.match_id = p_match_id and mp.status = 'CONFIRMED'
  loop
    perform private.notify(
      r.user_id, 'PARTICIPATION', 'RESULT_CONFIRMED', '경기 결과가 확정됐어요',
      private.result_confirmed_body(v_match.match_type, r.outcome, r.points),
      null, p_match_id, null
    );
  end loop;
  return true;
end;
$$;

-- pg_cron 작업. 막 끝난 매치에 결과 기록 요청 알림을 보내고, 기록 기간이 지난 매치를 확정합니다.
create function private.confirm_due_match_games(p_now timestamptz default now())
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  r record;
  v_requested integer := 0;
  v_confirmed integer := 0;
begin
  -- 1. 끝난 지 72시간이 안 된 매치(확정 참가자 2명 이상)에 결과 기록 요청을 한 번 보냅니다.
  --    이미 게임이나 기권·노쇼가 기록됐으면 알림 없이 표시만 남깁니다.
  for r in
    select m.id
    from public.matches m
    where m.status = 'OPEN'
      and m.match_type in ('GENERAL', 'RANKING')
      and m.ends_at <= p_now
      and m.ends_at + interval '72 hours' > p_now
      and not exists (
        select 1 from public.match_game_states s
        where s.match_id = m.id and s.requested_at is not null
      )
      and not exists (select 1 from public.match_results res where res.match_id = m.id)
      and (
        select count(*) from public.match_participants c
        where c.match_id = m.id and c.status = 'CONFIRMED'
      ) >= 2
    order by m.ends_at
  loop
    insert into public.match_game_states as s (match_id, requested_at)
    values (r.id, p_now)
    on conflict (match_id) do update
      set requested_at = excluded.requested_at, updated_at = excluded.requested_at
      where s.requested_at is null;
    continue when not found;
    v_requested := v_requested + 1;

    continue when exists (
      select 1 from public.match_games g where g.match_id = r.id and g.deleted_at is null
    ) or exists (
      select 1 from public.match_game_states s
      where s.match_id = r.id and cardinality(s.forfeit_ids) > 0
    );
    perform private.notify(
      mp.user_id, 'PARTICIPATION', 'RESULT_REQUESTED', '경기 결과를 기록해 주세요',
      '게임 결과를 기록하면 경기가 끝나고 72시간 뒤 자동으로 확정돼요.', null, r.id, null
    )
    from public.match_participants mp
    where mp.match_id = r.id and mp.status = 'CONFIRMED';
  end loop;

  -- 2. 기록 기간이 지난 매치를 확정합니다.
  for r in
    select s.match_id
    from public.match_game_states s
    join public.matches m on m.id = s.match_id
    where s.confirmed_at is null and m.ends_at + interval '72 hours' <= p_now
    order by m.ends_at
  loop
    if private.confirm_match_games(r.match_id, p_now) then
      v_confirmed := v_confirmed + 1;
    end if;
  end loop;

  return jsonb_build_object('requested', v_requested, 'confirmed', v_confirmed);
end;
$$;

-- ===========================================================================
-- 5. 화면에서 부르는 함수
-- ===========================================================================

-- 닉네임 목록(받은 id 순서대로). 프로필이 없으면 빠집니다.
create function private.nicknames_of(p_ids uuid[])
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(pp.nickname order by array_position(p_ids, pp.user_id)),
    '[]'::jsonb
  )
  from public.player_profiles pp
  where pp.user_id = any (p_ids);
$$;

-- 결과 화면 데이터: 매치 정보, 확정 참가자, 게임 목록, 기권·노쇼, 기록 기한, 확정 여부, 내 포인트.
-- 참가자가 아니면 확정된 결과만 볼 수 있습니다. 기록 기간이 지났으면 읽기 전에 확정합니다.
create function public.get_match_games(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_match public.matches;
  v_state public.match_game_states;
  v_legacy public.match_results;
  v_is_participant boolean;
  v_players jsonb;
  v_games jsonb;
  v_points jsonb;
begin
  select * into v_match from public.matches m where m.id = p_match_id;
  if v_match.id is null then
    raise exception '매치를 찾지 못했어요.' using errcode = 'RL004';
  end if;

  perform private.confirm_match_games(p_match_id, now());

  v_is_participant := exists (
    select 1 from public.match_participants mp
    where mp.match_id = p_match_id and mp.user_id = v_uid and mp.status = 'CONFIRMED'
  );
  select * into v_state from public.match_game_states s where s.match_id = p_match_id;
  select * into v_legacy from public.match_results res where res.match_id = p_match_id;

  if not v_is_participant
    and v_state.confirmed_at is null
    and coalesce(v_legacy.status, '') <> 'CONFIRMED' then
    raise exception '이 경기의 참가자만 볼 수 있어요.' using errcode = 'RL005';
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object('user_id', mp.user_id, 'nickname', pp.nickname)
    order by (mp.user_id = v_match.host_id) desc, mp.created_at, mp.user_id
  ), '[]'::jsonb)
  into v_players
  from public.match_participants mp
  join public.player_profiles pp on pp.user_id = mp.user_id
  where mp.match_id = p_match_id and mp.status = 'CONFIRMED';

  if v_legacy.id is not null then
    -- 옛 결과는 세트마다 한 게임으로 보여 줍니다. 게임 수가 같은 세트(기권·중단)는 이긴 팀 쪽으로 둡니다.
    select coalesce(jsonb_agg(
      jsonb_build_object(
        'id', null,
        'winner_ids', to_jsonb(case when s.a_won then v_legacy.team_a else v_legacy.team_b end),
        'loser_ids', to_jsonb(case when s.a_won then v_legacy.team_b else v_legacy.team_a end),
        'winner_nicknames', private.nicknames_of(
          case when s.a_won then v_legacy.team_a else v_legacy.team_b end
        ),
        'loser_nicknames', private.nicknames_of(
          case when s.a_won then v_legacy.team_b else v_legacy.team_a end
        ),
        'winner_score', greatest(s.a, s.b),
        'loser_score', least(s.a, s.b),
        'updated_by', v_legacy.submitted_by,
        'updated_by_nickname', (
          select pp.nickname from public.player_profiles pp
          where pp.user_id = v_legacy.submitted_by
        ),
        'updated_at', v_legacy.submitted_at,
        'created_at', v_legacy.submitted_at
      )
      order by s.i
    ), '[]'::jsonb)
    into v_games
    from (
      select
        u.a, u.b, u.i,
        case when u.a = u.b then v_legacy.winner_team = 'A' else u.a > u.b end as a_won
      from unnest(v_legacy.team_a_games, v_legacy.team_b_games) with ordinality as u(a, b, i)
    ) s;
  else
    select coalesce(jsonb_agg(
      jsonb_build_object(
        'id', g.id,
        'winner_ids', to_jsonb(g.winner_ids),
        'loser_ids', to_jsonb(g.loser_ids),
        'winner_nicknames', private.nicknames_of(g.winner_ids),
        'loser_nicknames', private.nicknames_of(g.loser_ids),
        'winner_score', g.winner_score,
        'loser_score', g.loser_score,
        'updated_by', g.updated_by,
        'updated_by_nickname', (
          select pp.nickname from public.player_profiles pp where pp.user_id = g.updated_by
        ),
        'updated_at', g.updated_at,
        'created_at', g.created_at
      )
      order by g.created_at, g.id
    ), '[]'::jsonb)
    into v_games
    from public.match_games g
    where g.match_id = p_match_id and g.deleted_at is null;
  end if;

  select jsonb_build_object('outcome', rp.outcome, 'points', rp.points)
  into v_points
  from public.ranking_points rp
  where rp.match_id = p_match_id and rp.user_id = v_uid;

  return jsonb_build_object(
    'match_id', v_match.id,
    'match_type', v_match.match_type,
    'format', v_match.format,
    'status', v_match.status,
    'starts_at', v_match.starts_at,
    'ends_at', v_match.ends_at,
    'court_name', (select c.name from public.courts c where c.id = v_match.court_id),
    'deadline', v_match.ends_at + interval '72 hours',
    'confirmed_at', case
      when v_legacy.id is not null then v_legacy.confirmed_at
      else v_state.confirmed_at
    end,
    'legacy', v_legacy.id is not null,
    'is_participant', v_is_participant,
    'forfeit_ids', to_jsonb(coalesce(v_state.forfeit_ids, '{}'::uuid[])),
    'players', v_players,
    'games', v_games,
    'my_points', v_points
  );
end;
$$;

-- 게임 추가. 새 게임 id를 돌려줍니다.
create function public.add_match_game(
  p_match_id uuid,
  p_winner_ids uuid[],
  p_loser_ids uuid[],
  p_winner_score integer default null,
  p_loser_score integer default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_match public.matches;
  v_id uuid;
begin
  select * into v_match from private.check_game_edit(v_uid, p_match_id, now());
  perform private.check_game_sides(v_match, p_winner_ids, p_loser_ids, p_winner_score, p_loser_score);
  if (
    select count(*) from public.match_games g
    where g.match_id = p_match_id and g.deleted_at is null
  ) >= 30 then
    raise exception '게임은 30개까지 기록할 수 있어요.' using errcode = 'RL006';
  end if;

  insert into public.match_games (
    match_id, winner_ids, loser_ids, winner_score, loser_score, created_by, updated_by
  )
  values (
    p_match_id, p_winner_ids, p_loser_ids, p_winner_score, p_loser_score, v_uid, v_uid
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- 게임 수정. 화면이 읽은 뒤 다른 참가자가 먼저 고쳤으면(updated_at이 다르면) RL004로 막습니다.
create function public.update_match_game(
  p_game_id uuid,
  p_expected_updated_at timestamptz,
  p_winner_ids uuid[],
  p_loser_ids uuid[],
  p_winner_score integer default null,
  p_loser_score integer default null
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_game public.match_games;
  v_match public.matches;
  v_updated timestamptz;
begin
  select * into v_game from public.match_games g where g.id = p_game_id;
  if v_game.id is null then
    raise exception '게임을 찾지 못했어요.' using errcode = 'RL004';
  end if;
  select * into v_match from private.check_game_edit(v_uid, v_game.match_id, now());

  select * into v_game from public.match_games g where g.id = p_game_id for update;
  if v_game.deleted_at is not null then
    raise exception '다른 참가자가 이 게임을 지웠어요.' using errcode = 'RL004';
  end if;
  if p_expected_updated_at is null or v_game.updated_at <> p_expected_updated_at then
    raise exception '다른 참가자가 먼저 고쳤어요. 최신 기록을 확인해 주세요.' using errcode = 'RL004';
  end if;
  perform private.check_game_sides(v_match, p_winner_ids, p_loser_ids, p_winner_score, p_loser_score);

  update public.match_games
  set winner_ids = p_winner_ids,
    loser_ids = p_loser_ids,
    winner_score = p_winner_score,
    loser_score = p_loser_score,
    updated_by = v_uid,
    updated_at = now()
  where id = p_game_id
  returning updated_at into v_updated;
  return v_updated;
end;
$$;

-- 게임 삭제(숨김). 수정과 같은 방식으로 먼저 고친 사람이 있으면 막습니다.
create function public.delete_match_game(p_game_id uuid, p_expected_updated_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_game public.match_games;
begin
  select * into v_game from public.match_games g where g.id = p_game_id;
  if v_game.id is null then
    raise exception '게임을 찾지 못했어요.' using errcode = 'RL004';
  end if;
  perform private.check_game_edit(v_uid, v_game.match_id, now());

  select * into v_game from public.match_games g where g.id = p_game_id for update;
  if v_game.deleted_at is not null then
    raise exception '다른 참가자가 이 게임을 지웠어요.' using errcode = 'RL004';
  end if;
  if p_expected_updated_at is null or v_game.updated_at <> p_expected_updated_at then
    raise exception '다른 참가자가 먼저 고쳤어요. 최신 기록을 확인해 주세요.' using errcode = 'RL004';
  end if;

  update public.match_games
  set deleted_at = now(), deleted_by = v_uid, updated_by = v_uid, updated_at = now()
  where id = p_game_id;
end;
$$;

-- 기권·노쇼 참가자 정하기(랭킹 매치만). 빈 목록이면 모두 지웁니다.
create function public.set_match_forfeits(p_match_id uuid, p_forfeit_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_match public.matches;
  v_ids uuid[] := coalesce(p_forfeit_ids, '{}');
  v_players integer;
begin
  select * into v_match from private.check_game_edit(v_uid, p_match_id, now());
  if v_match.match_type <> 'RANKING' then
    raise exception '기권·노쇼는 랭킹 매치에서만 기록해요.' using errcode = 'RL004';
  end if;
  if array_position(v_ids, null) is not null
    or (select count(distinct x) from unnest(v_ids) as t(x)) <> cardinality(v_ids) then
    raise exception '같은 플레이어를 두 번 고를 수 없어요.' using errcode = 'RL006';
  end if;
  if exists (
    select 1 from unnest(v_ids) as t(x)
    where not exists (
      select 1 from public.match_participants mp
      where mp.match_id = p_match_id and mp.user_id = t.x and mp.status = 'CONFIRMED'
    )
  ) then
    raise exception '이 경기 참가자만 고를 수 있어요.' using errcode = 'RL006';
  end if;
  select count(*) into v_players
  from public.match_participants mp
  where mp.match_id = p_match_id and mp.status = 'CONFIRMED';
  if cardinality(v_ids) >= v_players then
    raise exception '모든 참가자를 고를 수는 없어요.' using errcode = 'RL006';
  end if;

  update public.match_game_states
  set forfeit_ids = v_ids,
    forfeit_updated_by = v_uid,
    forfeit_updated_at = now(),
    updated_at = now()
  where match_id = p_match_id;
end;
$$;

-- 결과 기록 할 일(홈 배너, 매치 현황). 반환 모양은 옛 함수와 같고 task는 늘 INPUT입니다.
-- 끝난 지 72시간이 안 된 일반·랭킹 매치 중 아직 게임도 기권·노쇼도 기록되지 않은 매치입니다.
create or replace function public.list_my_result_tasks()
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
  select
    'INPUT'::text, mc.id, null::uuid, null::uuid, mc.ends_at + interval '72 hours',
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
    and mc.match_type in ('GENERAL', 'RANKING')
    and mc.status = 'OPEN'
    and mc.ends_at <= now()
    and mc.ends_at + interval '72 hours' > now()
    and mc.confirmed_count >= 2
    and not exists (select 1 from public.match_results res where res.match_id = mc.id)
    and not exists (
      select 1 from public.match_games g where g.match_id = mc.id and g.deleted_at is null
    )
    and not exists (
      select 1 from public.match_game_states s
      where s.match_id = mc.id and (s.confirmed_at is not null or cardinality(s.forfeit_ids) > 0)
    )
  order by 5;
end;
$$;

-- ===========================================================================
-- 6. 옛 결과 함수: 새 결과를 만들지 않게 막습니다(서명은 그대로).
--    이미 쌓인 옛 결과의 자동 확인(settle_due_items)과 봇 응답(private 함수)은 그대로 둡니다.
--    오류만 돌려주므로 호출한 사람 권한(security invoker)으로 둡니다.
-- ===========================================================================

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
security invoker
set search_path = ''
as $$
begin
  raise exception '결과 기록 방식이 바뀌었어요. 결과 기록 화면에서 게임을 추가해 주세요.'
    using errcode = 'RL004';
end;
$$;

create or replace function public.confirm_match_result(p_result_id uuid)
returns public.match_results
language plpgsql
security invoker
set search_path = ''
as $$
begin
  raise exception '결과 기록 방식이 바뀌었어요. 결과 기록 화면에서 게임을 확인해 주세요.'
    using errcode = 'RL004';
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
security invoker
set search_path = ''
as $$
begin
  raise exception '결과 기록 방식이 바뀌었어요. 결과 기록 화면에서 게임을 직접 고쳐 주세요.'
    using errcode = 'RL004';
end;
$$;

create or replace function public.respond_to_result_correction(p_dispute_id uuid, p_agree boolean)
returns public.match_results
language plpgsql
security invoker
set search_path = ''
as $$
begin
  raise exception '결과 기록 방식이 바뀌었어요. 결과 기록 화면에서 게임을 직접 고쳐 주세요.'
    using errcode = 'RL004';
end;
$$;

-- ===========================================================================
-- 7. 봇과 자동 갱신
-- ===========================================================================

-- 시드 게임 목록: 1게임(50%), 2게임(30%), 3게임(20%, 진 팀이 두 번째 게임을 이김).
-- a_won은 A팀이 그 게임을 이겼는지입니다. 같은 키는 늘 같은 결과입니다.
create function private.seed_games(p_key text, p_a_won boolean)
returns table (ord integer, a_won boolean, winner_score integer, loser_score integer)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_n integer;
  v_roll double precision;
  i integer;
begin
  v_roll := private.seed_rand(p_key || ':games');
  v_n := case when v_roll < 0.5 then 1 when v_roll < 0.8 then 2 else 3 end;
  for i in 1..v_n loop
    ord := i;
    a_won := case when v_n = 3 and i = 2 then not p_a_won else p_a_won end;
    v_roll := private.seed_rand(p_key || ':game:' || i);
    if v_roll < 0.08 then
      winner_score := 7; loser_score := 6;
    elsif v_roll < 0.22 then
      winner_score := 7; loser_score := 5;
    else
      winner_score := 6;
      loser_score := floor(private.seed_rand(p_key || ':game:' || i || ':lose') * 5)::integer;
    end if;
    return next;
  end loop;
end;
$$;

-- 봇(run_mock_bot 5단계): 실제 사용자와 함께 친 매치에 시드 플레이어가 게임 목록을 기록합니다.
-- 이미 게임이나 기권·노쇼가 있거나, 기록 기간이 아니거나, 옛 결과가 있으면 false입니다.
create or replace function private.bot_submit_result(p_match_id uuid, p_at timestamptz)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_match public.matches;
  v_seeds uuid[];
  v_team_a uuid[];
  v_team_b uuid[];
  v_a numeric;
  v_b numeric;
  v_p double precision;
  v_state public.match_game_states;
  v_game record;
begin
  select * into v_match from public.matches m where m.id = p_match_id;
  if v_match.id is null
    or v_match.status <> 'OPEN'
    or v_match.match_type not in ('GENERAL', 'RANKING')
    or p_at < v_match.ends_at
    or p_at >= v_match.ends_at + interval '72 hours'
    or exists (select 1 from public.match_results res where res.match_id = p_match_id) then
    return false;
  end if;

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
    v_team_a := v_seeds[1:2];
  else
    v_team_a := v_seeds[1:1];
  end if;
  select array_agg(x.user_id order by x.user_id) into v_team_b
  from (
    select mp.user_id
    from public.match_participants mp
    where mp.match_id = p_match_id and mp.status = 'CONFIRMED'
      and not (mp.user_id = any (v_team_a))
    order by mp.user_id
    limit cardinality(v_team_a)
  ) x;
  if coalesce(cardinality(v_team_b), 0) = 0 then
    return false;
  end if;

  select * into v_state from private.lock_game_state(p_match_id);
  if v_state.confirmed_at is not null
    or cardinality(v_state.forfeit_ids) > 0
    or exists (
      select 1 from public.match_games x where x.match_id = p_match_id and x.deleted_at is null
    ) then
    return false;
  end if;

  select avg(coalesce(pp.ntrp_value, 3.0)) into v_a
  from public.player_profiles pp where pp.user_id = any (v_team_a);
  select avg(coalesce(pp.ntrp_value, 3.0)) into v_b
  from public.player_profiles pp where pp.user_id = any (v_team_b);
  v_p := greatest(0.15, least(0.85, 0.5 + (v_a - v_b) * 0.5));

  for v_game in
    select * from private.seed_games(
      'bot:submit:' || p_match_id,
      private.seed_rand('bot:submit:' || p_match_id || ':win') < v_p
    )
  loop
    insert into public.match_games (
      match_id, winner_ids, loser_ids, winner_score, loser_score,
      created_by, updated_by, created_at, updated_at
    )
    values (
      p_match_id,
      case when v_game.a_won then v_team_a else v_team_b end,
      case when v_game.a_won then v_team_b else v_team_a end,
      v_game.winner_score, v_game.loser_score,
      v_seeds[1], v_seeds[1],
      p_at + make_interval(secs => v_game.ord), p_at + make_interval(secs => v_game.ord)
    );
  end loop;
  return true;
end;
$$;

-- 자동 갱신: 시드 플레이어끼리의 지난 경기. 랭킹 매치는 게임 목록을 남기고,
-- 랭킹이 비지 않게 기록 1~10시간 뒤 확정해 포인트를 남깁니다(실제 사용자 경기는 72시간 뒤 확정).
-- 매치를 고르는 부분은 20261130031500_polish_mock_bot의 같은 함수와 같습니다.
create or replace function private.seed_fill_past(p_day date, p_now timestamptz default now())
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_pool uuid[] := private.seed_player_pool();
  v_courts uuid[];
  v_n integer;
  v_hours integer[];
  v_used uuid[];
  v_key text;
  k integer;
  v_try integer;
  v_start timestamptz;
  v_roll double precision;
  v_type text;
  v_format text;
  v_cap integer;
  v_host uuid;
  v_host_ntrp numeric;
  v_others uuid[];
  v_all uuid[];
  v_match uuid;
  v_court uuid;
  v_team1 uuid[];
  v_team2 uuid[];
  v_p1 double precision;
  v_team1_won boolean;
  v_recorder uuid;
  v_recorded timestamptz;
  v_confirmed timestamptz;
  v_game record;
  v_inserted integer := 0;
begin
  if cardinality(v_pool) < 10 then
    return 0;
  end if;
  select array_agg(c.id order by c.id) into v_courts from public.courts c;

  v_n := 6 + floor(private.seed_rand(format('past:%s:n', p_day)) * 4)::integer;
  select array_agg(x.h order by x.h, x.g) into v_hours
  from (
    select
      g,
      (array[7, 9, 10, 13, 15, 19, 20, 21])[
        1 + floor(private.seed_rand(format('past:%s:hour:%s', p_day, g)) * 8)::integer
      ] as h
    from generate_series(1, v_n) as g
  ) x;

  for k in 1..v_n loop
    -- 경기 하나 단위로 중복을 막습니다(예전 시드와 같은 id 규칙).
    v_match := md5('rallit-seed:past:' || p_day || ':' || k)::uuid;
    continue when exists (select 1 from public.matches m where m.id = v_match);
    v_start := (p_day + make_time(v_hours[k], 0, 0)) at time zone 'Asia/Seoul';
    continue when v_start + interval '2 hours' > p_now - interval '30 minutes';
    v_key := format('past:%s:%s', p_day, k);

    -- 그날 이미 경기가 있는 사람(체험용 데이터 포함)은 빼고 고릅니다.
    select coalesce(array_agg(distinct mp.user_id), '{}') into v_used
    from public.match_participants mp
    join public.matches m on m.id = mp.match_id
    where (m.starts_at at time zone 'Asia/Seoul')::date = p_day
      and mp.status in ('PENDING', 'PAYMENT_PENDING', 'CONFIRMED');

    v_roll := private.seed_rand(v_key || ':type');
    if v_roll < 0.68 then
      v_type := 'RANKING'; v_format := 'SINGLES';
    elsif v_roll < 0.80 then
      v_type := 'RANKING'; v_format := 'DOUBLES';
    elsif v_roll < 0.88 then
      v_type := 'GENERAL'; v_format := 'DOUBLES';
    elsif v_roll < 0.94 then
      v_type := 'GENERAL'; v_format := 'SINGLES';
    else
      v_type := 'RALLY'; v_format := 'RALLY';
    end if;
    v_cap := private.capacity_for(v_format);

    v_host := null;
    for v_try in 1..30 loop
      v_host := v_pool[
        1 + floor(private.seed_rand(v_key || ':host:' || v_try) * cardinality(v_pool))::integer
      ];
      exit when not (v_host = any (v_used));
      v_host := null;
    end loop;
    continue when v_host is null;

    select coalesce(pp.ntrp_value, 3.0) into v_host_ntrp
    from public.player_profiles pp where pp.user_id = v_host;

    -- 실력이 비슷한(NTRP 0.5 차이 이내) 상대를 먼저 찾고, 없으면 1.0 차이까지 넓힙니다.
    select array_agg(x.user_id order by x.ord) into v_others
    from (
      select pp.user_id, md5(v_key || pp.user_id) as ord
      from public.player_profiles pp
      where private.is_seed(pp.user_id)
        and pp.user_id <> v_host
        and not (pp.user_id = any (v_used))
        and abs(coalesce(pp.ntrp_value, 3.0) - v_host_ntrp) <= 0.5
      order by ord
      limit v_cap - 1
    ) x;
    if coalesce(cardinality(v_others), 0) < v_cap - 1 then
      select array_agg(x.user_id order by x.ord) into v_others
      from (
        select pp.user_id, md5(v_key || pp.user_id) as ord
        from public.player_profiles pp
        where private.is_seed(pp.user_id)
          and pp.user_id <> v_host
          and not (pp.user_id = any (v_used))
          and abs(coalesce(pp.ntrp_value, 3.0) - v_host_ntrp) <= 1.0
        order by ord
        limit v_cap - 1
      ) x;
    end if;
    continue when coalesce(cardinality(v_others), 0) < v_cap - 1;
    v_all := array[v_host] || v_others;

    -- 호스트의 활동 지역 코트를 고르고, 없으면 아무 코트나 고릅니다.
    v_court := null;
    select c.id into v_court
    from public.courts c
    join public.player_profiles pp on pp.user_id = v_host
    where c.district = any (pp.activity_districts)
    order by md5(v_key || c.id)
    limit 1;
    if v_court is null then
      v_court := v_courts[
        1 + floor(private.seed_rand(v_key || ':court') * cardinality(v_courts))::integer
      ];
    end if;

    insert into public.matches (
      id, host_id, match_type, format, starts_at, ends_at, court_id, fee_per_person,
      capacity, ntrp_min, ntrp_max, created_at
    )
    select
      v_match, v_host, v_type, v_format, v_start, v_start + interval '2 hours', v_court,
      (8 + floor(private.seed_rand(v_key || ':fee') * 7)::integer) * 1000, v_cap,
      min(coalesce(pp.ntrp_value, 3.0)), max(coalesce(pp.ntrp_value, 3.0)),
      v_start - interval '6 days'
    from public.player_profiles pp
    where pp.user_id = any (v_all)
    on conflict (id) do nothing;
    continue when not found;

    insert into public.match_participants (
      match_id, user_id, status, source, paid_at, status_changed_at, created_at
    )
    select
      v_match, u, 'CONFIRMED',
      case when u = v_host then 'HOST' else 'APPLICATION' end,
      case when u = v_host then null else v_start - interval '3 days' end,
      v_start - interval '3 days',
      v_start - interval '5 days'
    from unnest(v_all) as t(u);
    v_inserted := v_inserted + 1;

    continue when v_type <> 'RANKING';

    if v_format = 'SINGLES' then
      v_team1 := array[v_host];
      v_team2 := v_others;
    else
      v_team1 := array[v_host, v_others[1]];
      v_team2 := v_others[2:3];
    end if;

    -- NTRP가 높은 팀이 이길 확률을 조금 높입니다(15~85%).
    select 0.5 + (t1.a - t2.a) * 0.5 into v_p1
    from
      (select avg(coalesce(pp.ntrp_value, 3.0)) as a
        from public.player_profiles pp where pp.user_id = any (v_team1)) t1,
      (select avg(coalesce(pp.ntrp_value, 3.0)) as a
        from public.player_profiles pp where pp.user_id = any (v_team2)) t2;
    v_p1 := greatest(0.15, least(0.85, v_p1));
    v_team1_won := private.seed_rand(v_key || ':win') < v_p1;

    -- 경기가 끝나고 20분~3시간 뒤에 한 사람이 게임을 모두 기록한 것으로 둡니다.
    v_recorder := case
      when private.seed_rand(v_key || ':submit') < 0.5 then v_team1[1]
      else v_team2[1]
    end;
    v_recorded := least(
      v_start + interval '2 hours'
        + make_interval(mins => 20 + floor(private.seed_rand(v_key || ':submitted') * 160)::integer),
      p_now - interval '2 minutes'
    );
    for v_game in select * from private.seed_games(v_key, v_team1_won) loop
      insert into public.match_games (
        match_id, winner_ids, loser_ids, winner_score, loser_score,
        created_by, updated_by, created_at, updated_at
      )
      values (
        v_match,
        case when v_game.a_won then v_team1 else v_team2 end,
        case when v_game.a_won then v_team2 else v_team1 end,
        v_game.winner_score, v_game.loser_score,
        v_recorder, v_recorder,
        v_recorded + make_interval(secs => v_game.ord), v_recorded + make_interval(secs => v_game.ord)
      );
    end loop;

    v_confirmed := greatest(
      least(
        v_recorded
          + make_interval(hours => 1 + floor(private.seed_rand(v_key || ':confirm') * 10)::integer),
        p_now - interval '1 minute'
      ),
      v_recorded + interval '10 seconds'
    );
    insert into public.match_game_states (
      match_id, requested_at, confirmed_at, created_at, updated_at
    )
    values (v_match, v_start + interval '2 hours', v_confirmed, v_recorded, v_confirmed)
    on conflict (match_id) do nothing;

    perform private.record_game_points(v_match, v_confirmed);
  end loop;

  return v_inserted;
end;
$$;

-- ===========================================================================
-- 8. 권한과 작업
-- ===========================================================================

revoke execute on all functions in schema private from public, anon, authenticated;

revoke execute on function public.get_match_games(uuid) from public, anon;
revoke execute on function public.add_match_game(uuid, uuid[], uuid[], integer, integer)
  from public, anon;
revoke execute on function public.update_match_game(
  uuid, timestamptz, uuid[], uuid[], integer, integer
) from public, anon;
revoke execute on function public.delete_match_game(uuid, timestamptz) from public, anon;
revoke execute on function public.set_match_forfeits(uuid, uuid[]) from public, anon;
revoke execute on function public.list_my_result_tasks() from public, anon;

grant execute on function public.get_match_games(uuid) to authenticated;
grant execute on function public.add_match_game(uuid, uuid[], uuid[], integer, integer)
  to authenticated;
grant execute on function public.update_match_game(
  uuid, timestamptz, uuid[], uuid[], integer, integer
) to authenticated;
grant execute on function public.delete_match_game(uuid, timestamptz) to authenticated;
grant execute on function public.set_match_forfeits(uuid, uuid[]) to authenticated;
grant execute on function public.list_my_result_tasks() to authenticated;

-- 10분마다 결과 기록 요청 알림과 자동 확정. 같은 이름의 작업이 있으면 바꿔서 하나만 남깁니다.
select cron.schedule(
  'rallit-confirm-match-games',
  '*/10 * * * *',
  'select private.confirm_due_match_games()'
);
