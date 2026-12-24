-- 노쇼는 게임 기록으로 판단하고, 기권은 게임마다 기록합니다(MCH-05, 2026-12-23 회의 결정).
--
-- 1. 노쇼를 따로 고르지 않습니다. 확정할 때 게임이 1개 이상이면 기록에 이름이 있는 사람(기권 포함)은
--    참석이고, 이름이 없는 확정 참가자는 노쇼(NO_SHOW, -3P)입니다. 전에는 참가 1P를 줬습니다.
--    게임이 0개면 경기 무효라 아무에게도 포인트를 주지 않습니다(옛 매치 단위 기권 기록만 있어도 같음).
-- 2. 기권은 match_games.forfeit_ids에 게임마다 둡니다. 기권한 사람은 늘 진 쪽에 있고, 한 게임이라도
--    기권하면 그 매치 결과는 RETIRE_LOSS(-3P)입니다. 기권한 게임은 이긴 쪽을 비워 둘 수 있고,
--    앞서던 사람이 기권할 수 있어 이긴 쪽 스코어가 더 크지 않아도 됩니다.
-- 3. 새 화면은 record_match_game(추가)과 edit_match_game(수정)을 부릅니다. 이미 배포된 화면이 부르는
--    add_match_game, update_match_game, set_match_forfeits는 그대로 동작합니다. update_match_game으로
--    고치면 진 쪽에 남은 기권자만 남깁니다.
-- 4. 옛 매치 단위 기권 기록(match_game_states.forfeit_ids)은 지우지 않고 계속 읽습니다. 새 화면은 더 만들지 않습니다.
-- 5. get_match_games의 게임마다 forfeit_ids를, 확정된 랭킹 매치에는 참가자별 포인트(player_points)를 더합니다.
-- 6. 랭킹 매치의 결과 기록 요청 알림 문구를 따로 두고, 확정 알림은 노쇼와 기권을 나눠 알려 줍니다.
-- 7. 봇(bot_submit_result)은 확정 참가자 모두를 한 게임 이상에 넣습니다. seed_fill_past는 정원을 채운
--    매치의 전원을 두 팀에 넣으므로 바꾸지 않습니다.
--
-- 오류 코드는 20261221170000과 같습니다(RL003 기한, RL004 상태, RL005 권한, RL006 입력값).

-- ===========================================================================
-- 1. 테이블
-- ===========================================================================

alter table public.match_games add column forfeit_ids uuid[] not null default '{}';

comment on column public.match_games.forfeit_ids is
  '이 게임에서 기권한 플레이어. 늘 진 쪽(loser_ids)에 있습니다. 랭킹 매치를 확정할 때 -3P를 받습니다.';
comment on column public.match_game_states.forfeit_ids is
  '옛 매치 단위 기권·노쇼 기록. 읽기만 하고, 새 화면은 게임마다 match_games.forfeit_ids에 기록합니다.';

alter table public.match_games drop constraint match_games_sides_check;
alter table public.match_games add constraint match_games_sides_check check (
  cardinality(winner_ids) between 0 and 2
  and cardinality(loser_ids) between 1 and 2
  and not (winner_ids && loser_ids)
  and forfeit_ids <@ loser_ids
  and (cardinality(winner_ids) >= 1 or cardinality(forfeit_ids) >= 1)
);

alter table public.match_games drop constraint match_games_score_check;
alter table public.match_games add constraint match_games_score_check check (
  (winner_score is null or winner_score between 0 and 99)
  and (loser_score is null or loser_score between 0 and 99)
  and (
    winner_score is null
    or loser_score is null
    or winner_score > loser_score
    or cardinality(forfeit_ids) >= 1
  )
);

-- ===========================================================================
-- 2. 점수 계산
-- ===========================================================================

-- 확정된 랭킹 매치의 게임 목록으로 참가자마다 포인트 한 행을 남깁니다. 남긴 행 수를 돌려줍니다.
-- 이미 포인트가 있는 참가자는 건너뜁니다(같은 매치를 두 번 확정해도 한 번만 기록).
-- 게임이 없으면 무효라 남기지 않고, 게임에 이름이 없는 확정 참가자는 노쇼로 남깁니다.
create or replace function private.record_game_points(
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

  if not exists (
    select 1 from public.match_games g where g.match_id = p_match_id and g.deleted_at is null
  ) then
    return 0;
  end if;

  -- 게임마다 기록한 기권과 옛 매치 단위 기권 기록을 함께 봅니다.
  select coalesce(array_agg(distinct t.x), '{}') into v_forfeits
  from (
    select unnest(g.forfeit_ids) as x
    from public.match_games g
    where g.match_id = p_match_id and g.deleted_at is null
    union all
    select unnest(s.forfeit_ids)
    from public.match_game_states s
    where s.match_id = p_match_id
  ) t;

  select array_agg(mp.user_id order by mp.user_id) into v_players
  from public.match_participants mp
  where mp.match_id = p_match_id and mp.status = 'CONFIRMED';
  if coalesce(cardinality(v_players), 0) < 2 then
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
      when v_wins + v_losses = 0 then 'NO_SHOW'
      when v_uid = any (v_forfeits) then 'RETIRE_LOSS'
      when v_wins > v_losses then 'WIN'
      when v_wins < v_losses then 'LOSS'
      else 'DRAW'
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
-- 3. 입력 검사
-- ===========================================================================

-- 게임의 양쪽 플레이어, 기권한 플레이어, 스코어를 검사합니다.
-- 기권이 있으면 이긴 쪽을 비워 둘 수 있고 스코어 크기는 보지 않습니다.
create function private.check_game_entry(
  p_match public.matches,
  p_winner_ids uuid[],
  p_loser_ids uuid[],
  p_forfeit_ids uuid[],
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
  v_winners uuid[] := coalesce(p_winner_ids, '{}');
  v_losers uuid[] := coalesce(p_loser_ids, '{}');
  v_forfeits uuid[] := coalesce(p_forfeit_ids, '{}');
begin
  if cardinality(v_forfeits) = 0 and (cardinality(v_winners) = 0 or cardinality(v_losers) = 0) then
    raise exception '이긴 쪽과 진 쪽 플레이어를 한 명 이상 골라 주세요.' using errcode = 'RL006';
  end if;
  if cardinality(v_winners) > v_max or cardinality(v_losers) > v_max then
    if v_max = 1 then
      raise exception '단식은 한쪽에 한 명만 고를 수 있어요.' using errcode = 'RL006';
    end if;
    raise exception '한쪽에 두 명까지 고를 수 있어요.' using errcode = 'RL006';
  end if;
  if (select count(distinct x) from unnest(v_winners || v_losers) as t(x))
      <> cardinality(v_winners) + cardinality(v_losers)
    or array_position(v_winners || v_losers, null) is not null then
    raise exception '같은 플레이어를 두 번 고를 수 없어요.' using errcode = 'RL006';
  end if;
  if not (v_forfeits <@ v_losers)
    or array_position(v_forfeits, null) is not null
    or (select count(distinct x) from unnest(v_forfeits) as t(x)) <> cardinality(v_forfeits) then
    raise exception '기권한 플레이어는 진 쪽에 있어야 해요.' using errcode = 'RL006';
  end if;
  if exists (
    select 1 from unnest(v_winners || v_losers) as t(x)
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
  if cardinality(v_forfeits) = 0
    and p_winner_score is not null and p_loser_score is not null
    and p_winner_score <= p_loser_score then
    raise exception '이긴 쪽 스코어가 진 쪽보다 커야 해요.' using errcode = 'RL006';
  end if;
end;
$$;

-- 기권 없는 게임 검사(add_match_game, update_match_game이 부릅니다).
create or replace function private.check_game_sides(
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
begin
  perform private.check_game_entry(
    p_match, p_winner_ids, p_loser_ids, '{}', p_winner_score, p_loser_score
  );
end;
$$;

-- ===========================================================================
-- 4. 확정과 알림
-- ===========================================================================

-- 확정 알림 본문. 랭킹 매치는 받은 포인트를 알려 줍니다.
create or replace function private.result_confirmed_body(
  p_match_type text,
  p_outcome text,
  p_points integer
)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_match_type <> 'RANKING' or p_outcome is null then '게임 기록을 확인해 보세요.'
    when p_outcome = 'NO_SHOW' then
      format('게임 기록에 이름이 없어 노쇼로 랭킹 포인트 %sP가 빠졌어요.', abs(p_points))
    when p_outcome = 'RETIRE_LOSS' then
      format('기권으로 랭킹 포인트 %sP가 빠졌어요.', abs(p_points))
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
-- 게임이 0개면 무효라 확정 시각만 남기고 포인트와 알림은 없습니다.
create or replace function private.confirm_match_games(p_match_id uuid, p_now timestamptz default now())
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
  if not exists (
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
-- 한 매치가 실패하면 경고만 남기고 다음 매치로 넘어갑니다.
create or replace function private.confirm_due_match_games(p_now timestamptz default now())
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  r record;
  v_requested integer := 0;
  v_confirmed integer := 0;
  v_failed integer := 0;
begin
  -- 1. 끝난 지 72시간이 안 된 매치(확정 참가자 2명 이상)에 결과 기록 요청을 한 번 보냅니다.
  --    이미 게임이 기록됐으면 알림 없이 표시만 남깁니다. 랭킹 매치는 문구가 따로 있습니다(4476:35769).
  for r in
    select m.id, m.match_type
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
    begin
      insert into public.match_game_states as s (match_id, requested_at)
      values (r.id, p_now)
      on conflict (match_id) do update
        set requested_at = excluded.requested_at, updated_at = excluded.requested_at
        where s.requested_at is null;
      continue when not found;
      v_requested := v_requested + 1;

      continue when exists (
        select 1 from public.match_games g where g.match_id = r.id and g.deleted_at is null
      );
      perform private.notify(
        mp.user_id, 'PARTICIPATION', 'RESULT_REQUESTED',
        case
          when r.match_type = 'RANKING' then '랭킹 매치 결과를 확인해 주세요'
          else '경기 결과를 기록해 주세요'
        end,
        case
          when r.match_type = 'RANKING' then '게임 기록에 따라 순위가 변동돼요.'
          else '게임 결과를 기록하면 경기가 끝나고 72시간 뒤 자동으로 확정돼요.'
        end,
        null, r.id, null
      )
      from public.match_participants mp
      where mp.match_id = r.id and mp.status = 'CONFIRMED';
    exception when others then
      raise warning 'confirm_due_match_games: 결과 기록 요청 실패 match=% (%: %)',
        r.id, sqlstate, sqlerrm;
      v_failed := v_failed + 1;
    end;
  end loop;

  -- 2. 기록 기간이 지난 매치를 확정합니다.
  for r in
    select s.match_id
    from public.match_game_states s
    join public.matches m on m.id = s.match_id
    where s.confirmed_at is null and m.ends_at + interval '72 hours' <= p_now
    order by m.ends_at
  loop
    begin
      if private.confirm_match_games(r.match_id, p_now) then
        v_confirmed := v_confirmed + 1;
      end if;
    exception when others then
      raise warning 'confirm_due_match_games: 확정 실패 match=% (%: %)',
        r.match_id, sqlstate, sqlerrm;
      v_failed := v_failed + 1;
    end;
  end loop;

  return jsonb_build_object(
    'requested', v_requested, 'confirmed', v_confirmed, 'failed', v_failed
  );
end;
$$;

-- ===========================================================================
-- 5. 화면에서 부르는 함수
-- ===========================================================================

-- 결과 화면 데이터: 매치 정보, 확정 참가자, 게임 목록, 기권·노쇼, 기록 기한, 확정 여부, 내 포인트,
-- 확정된 랭킹 매치의 참가자별 포인트, 동시 수정 확인용 version. 참가자가 아니면 확정된 결과만 볼 수 있습니다.
-- 기록 기간이 지났으면 읽기 전에 확정하고(실패해도 읽기는 계속), 참가자가 읽으면 본 시각을 남깁니다.
create or replace function public.get_match_games(p_match_id uuid)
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
  v_player_points jsonb;
begin
  select * into v_match from public.matches m where m.id = p_match_id;
  if v_match.id is null then
    raise exception '매치를 찾지 못했어요.' using errcode = 'RL004';
  end if;

  begin
    perform private.confirm_match_games(p_match_id, now());
  exception when others then
    raise warning 'get_match_games: 확정 실패 match=% (%: %)', p_match_id, sqlstate, sqlerrm;
  end;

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

  if v_is_participant and v_legacy.id is null and v_state.confirmed_at is null then
    insert into public.match_game_reads (match_id, user_id, read_at)
    values (p_match_id, v_uid, now())
    on conflict (match_id, user_id) do update set read_at = excluded.read_at;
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
        'forfeit_ids', '[]'::jsonb,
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
        'forfeit_ids', to_jsonb(g.forfeit_ids),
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

  -- 확정된 랭킹 매치는 실제로 남긴 포인트를 보여 줍니다(규칙이 바뀌기 전에 확정된 매치도 맞게 나오도록).
  if v_match.match_type = 'RANKING' then
    select coalesce(jsonb_agg(
      jsonb_build_object('user_id', rp.user_id, 'outcome', rp.outcome, 'points', rp.points)
      order by rp.user_id
    ), '[]'::jsonb)
    into v_player_points
    from public.ranking_points rp
    where rp.match_id = p_match_id;
  end if;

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
    'my_points', v_points,
    'player_points', coalesce(v_player_points, '[]'::jsonb),
    'version', coalesce(v_state.version, 0)
  );
end;
$$;

-- 게임 추가(새 화면). 기권한 플레이어를 함께 받습니다. 새 게임 id를 돌려줍니다.
-- p_expected_version이 지금과 다르면 RL004입니다.
create function public.record_match_game(
  p_match_id uuid,
  p_expected_version integer,
  p_winner_ids uuid[],
  p_loser_ids uuid[],
  p_forfeit_ids uuid[],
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
  perform private.check_game_version(p_match_id, p_expected_version);
  perform private.check_game_entry(
    v_match, p_winner_ids, p_loser_ids, p_forfeit_ids, p_winner_score, p_loser_score
  );
  if (
    select count(*) from public.match_games g
    where g.match_id = p_match_id and g.deleted_at is null
  ) >= 30 then
    raise exception '게임은 30개까지 기록할 수 있어요.' using errcode = 'RL006';
  end if;

  insert into public.match_games (
    match_id, winner_ids, loser_ids, forfeit_ids, winner_score, loser_score, created_by, updated_by
  )
  values (
    p_match_id, coalesce(p_winner_ids, '{}'), p_loser_ids, coalesce(p_forfeit_ids, '{}'),
    p_winner_score, p_loser_score, v_uid, v_uid
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- 게임 수정(새 화면). 기권한 플레이어를 함께 받습니다. 읽은 뒤 다른 참가자가 먼저 고쳤으면 RL004입니다.
create function public.edit_match_game(
  p_game_id uuid,
  p_expected_updated_at timestamptz,
  p_winner_ids uuid[],
  p_loser_ids uuid[],
  p_forfeit_ids uuid[],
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
  perform private.check_game_entry(
    v_match, p_winner_ids, p_loser_ids, p_forfeit_ids, p_winner_score, p_loser_score
  );

  update public.match_games
  set winner_ids = coalesce(p_winner_ids, '{}'),
    loser_ids = p_loser_ids,
    forfeit_ids = coalesce(p_forfeit_ids, '{}'),
    winner_score = p_winner_score,
    loser_score = p_loser_score,
    updated_by = v_uid,
    updated_at = now()
  where id = p_game_id
  returning updated_at into v_updated;
  return v_updated;
end;
$$;

-- 게임 수정. 화면이 읽은 뒤 다른 참가자가 먼저 고쳤으면(updated_at이 다르면) RL004로 막습니다.
-- 옛 화면용입니다. 기권자는 진 쪽에 남은 사람만 남깁니다.
create or replace function public.update_match_game(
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
    forfeit_ids = array(
      select t.x from unnest(v_game.forfeit_ids) as t(x) where t.x = any (p_loser_ids)
    ),
    winner_score = p_winner_score,
    loser_score = p_loser_score,
    updated_by = v_uid,
    updated_at = now()
  where id = p_game_id
  returning updated_at into v_updated;
  return v_updated;
end;
$$;

-- 결과 기록 할 일(홈 배너, 매치 현황). 반환 모양은 옛 함수와 같습니다.
-- 끝난 지 72시간이 안 된 일반·랭킹 매치(확정 전) 중
--   INPUT: 아직 게임이 기록되지 않은 매치(옛 매치 단위 기권 기록만 있어도 무효라 여기에 듭니다)
--   CONFIRM: 다른 참가자가 기록·수정한 뒤 내가 결과 화면을 아직 보지 않은 매치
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
    t.kind, mc.id, null::uuid, null::uuid, mc.ends_at + interval '72 hours',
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
  left join public.match_game_states s on s.match_id = mc.id
  cross join lateral (
    select case
      when not exists (
        select 1 from public.match_games g where g.match_id = mc.id and g.deleted_at is null
      ) then 'INPUT'
      when greatest(
        (
          select max(g.updated_at) from public.match_games g
          where g.match_id = mc.id and g.updated_by is distinct from v_uid
        ),
        case when s.forfeit_updated_by is distinct from v_uid then s.forfeit_updated_at end
      ) > coalesce(
        (
          select r.read_at from public.match_game_reads r
          where r.match_id = mc.id and r.user_id = v_uid
        ),
        '-infinity'::timestamptz
      ) then 'CONFIRM'
    end as kind
  ) t
  where mp.user_id = v_uid
    and mp.status = 'CONFIRMED'
    and mc.match_type in ('GENERAL', 'RANKING')
    and mc.status = 'OPEN'
    and mc.ends_at <= now()
    and mc.ends_at + interval '72 hours' > now()
    and mc.confirmed_count >= 2
    and not exists (select 1 from public.match_results res where res.match_id = mc.id)
    and s.confirmed_at is null
    and t.kind is not null
  order by 5;
end;
$$;

-- ===========================================================================
-- 6. 봇
-- ===========================================================================

-- 봇(run_mock_bot 5단계): 실제 사용자와 함께 친 매치에 시드 플레이어가 게임 목록을 기록합니다.
-- 이미 게임이나 기권·노쇼가 있거나, 기록 기간이 아니거나, 옛 결과가 있으면 false입니다.
-- 게임에 이름이 없는 확정 참가자는 노쇼가 되므로, 두 팀에 들지 못한 사람도 한 게임 이상에 넣습니다.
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
  v_size integer;
  v_rest uuid[];
  v_side_a uuid[];
  v_side_b uuid[];
  v_ord integer := 10;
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

  -- 두 팀에 들지 못한 확정 참가자끼리 한 게임씩 더 넣고, 모자란 자리는 앞에서 뛴 사람으로 채웁니다.
  v_size := cardinality(v_team_a);
  select coalesce(array_agg(mp.user_id order by mp.user_id), '{}') into v_rest
  from public.match_participants mp
  where mp.match_id = p_match_id and mp.status = 'CONFIRMED'
    and not (mp.user_id = any (v_team_a || v_team_b));
  while cardinality(v_rest) > 0 loop
    v_side_a := v_rest[1:v_size];
    v_side_b := v_rest[v_size + 1:v_size * 2];
    v_side_a := v_side_a || v_team_b[1:v_size - cardinality(v_side_a)];
    v_side_b := v_side_b || v_team_a[1:v_size - cardinality(v_side_b)];
    v_rest := v_rest[v_size * 2 + 1:];
    v_ord := v_ord + 1;
    insert into public.match_games (
      match_id, winner_ids, loser_ids, winner_score, loser_score,
      created_by, updated_by, created_at, updated_at
    )
    select
      p_match_id,
      case when x.a_won then v_side_a else v_side_b end,
      case when x.a_won then v_side_b else v_side_a end,
      6, floor(private.seed_rand('bot:submit:' || p_match_id || ':rest:' || v_ord || ':lose') * 5),
      v_seeds[1], v_seeds[1],
      p_at + make_interval(secs => v_ord), p_at + make_interval(secs => v_ord)
    from (
      select private.seed_rand('bot:submit:' || p_match_id || ':rest:' || v_ord) < 0.5 as a_won
    ) x;
  end loop;
  return true;
end;
$$;

-- ===========================================================================
-- 7. 권한
-- ===========================================================================

revoke execute on function private.check_game_entry(
  public.matches, uuid[], uuid[], uuid[], integer, integer
) from public, anon, authenticated;

revoke execute on function public.record_match_game(
  uuid, integer, uuid[], uuid[], uuid[], integer, integer
) from public, anon;
revoke execute on function public.edit_match_game(
  uuid, timestamptz, uuid[], uuid[], uuid[], integer, integer
) from public, anon;

grant execute on function public.record_match_game(
  uuid, integer, uuid[], uuid[], uuid[], integer, integer
) to authenticated;
grant execute on function public.edit_match_game(
  uuid, timestamptz, uuid[], uuid[], uuid[], integer, integer
) to authenticated;
