-- 게임 목록 결과 기록을 다듬습니다(20261221170000_add_match_games.sql 이후).
--
-- 1. 결과 확인 할 일: 다른 참가자가 게임이나 기권·노쇼를 기록·수정했는데 내가 결과 화면을 아직
--    보지 않았으면 list_my_result_tasks가 task 'CONFIRM'을 돌려줍니다(반환 모양은 그대로).
--    결과 화면(get_match_games)을 열 때 match_game_reads에 본 시각을 남깁니다.
-- 2. 동시 수정 확인: match_game_states.version은 게임이나 기권·노쇼가 바뀔 때마다 1씩 오릅니다.
--    p_expected_version을 받는 add_match_game과 set_match_forfeits를 더합니다. 화면이 읽은
--    version이 지금과 다르면 RL004로 막습니다. 같은 게임을 두 사람이 동시에 추가하는 일을 막기 위해서입니다.
--    함수를 지우지 않으려고 옛 서명(확인 없음)은 남기고 화면에서 부르지 못하게 권한만 거둡니다.
-- 3. 닉네임 목록(nicknames_of)은 프로필이 없는 플레이어 자리에 null을 둬서 id와 순서가 어긋나지 않게 합니다.
-- 4. 자동 확정(confirm_due_match_games)은 한 매치가 실패해도 다른 매치를 계속 확정하고,
--    결과 화면을 읽을 때 확정이 실패해도 화면은 읽히게 합니다.

-- ===========================================================================
-- 1. 테이블
-- ===========================================================================

alter table public.match_game_states add column version integer not null default 0;

comment on column public.match_game_states.version is
  '게임이나 기권·노쇼가 바뀔 때마다 1씩 오르는 값. 추가와 기권·노쇼 저장에서 동시 수정을 확인합니다.';

create table public.match_game_reads (
  match_id uuid not null references public.matches (id) on delete cascade,
  user_id uuid not null references public.player_profiles (user_id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (match_id, user_id)
);

comment on table public.match_game_reads is
  '참가자가 결과 화면을 마지막으로 본 시각. 결과 확인 할 일(list_my_result_tasks)에 씁니다. 쓰기는 get_match_games만 합니다.';

alter table public.match_game_reads enable row level security;

create policy "본인 행만 조회"
  on public.match_game_reads for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.match_game_reads from anon, authenticated;
grant select on public.match_game_reads to authenticated;

-- ===========================================================================
-- 2. version 올리기
-- ===========================================================================

-- 게임을 추가·수정·삭제(숨김)하면 매치의 version을 올립니다.
create function private.bump_match_game_version()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.match_game_states set version = version + 1 where match_id = new.match_id;
  return null;
end;
$$;

create trigger match_games_bump_version
  after insert or update on public.match_games
  for each row execute function private.bump_match_game_version();

-- 기권·노쇼 참가자가 바뀌면 version을 올립니다.
create function private.bump_forfeit_version()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.forfeit_ids is distinct from old.forfeit_ids then
    new.version := old.version + 1;
  end if;
  return new;
end;
$$;

create trigger match_game_states_bump_version
  before update on public.match_game_states
  for each row execute function private.bump_forfeit_version();

-- 화면이 읽은 version이 지금과 다르면 막습니다. null이면 확인하지 않습니다.
-- check_game_edit가 기록 상태 행을 잠근 뒤에 부릅니다.
create function private.check_game_version(p_match_id uuid, p_expected_version integer)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_expected_version is not null and p_expected_version is distinct from (
    select s.version from public.match_game_states s where s.match_id = p_match_id
  ) then
    raise exception '다른 참가자가 먼저 고쳤어요. 최신 기록을 확인해 주세요.' using errcode = 'RL004';
  end if;
end;
$$;

-- ===========================================================================
-- 3. 닉네임 목록
-- ===========================================================================

-- 닉네임 목록(받은 id 순서대로). 프로필이 없으면 그 자리는 null입니다.
create or replace function private.nicknames_of(p_ids uuid[])
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(pp.nickname order by u.i), '[]'::jsonb)
  from unnest(p_ids) with ordinality as u(id, i)
  left join public.player_profiles pp on pp.user_id = u.id;
$$;

-- ===========================================================================
-- 4. 자동 확정
-- ===========================================================================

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
-- 동시 수정 확인용 version. 참가자가 아니면 확정된 결과만 볼 수 있습니다.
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
    'my_points', v_points,
    'version', coalesce(v_state.version, 0)
  );
end;
$$;

-- 게임 추가. 새 게임 id를 돌려줍니다. p_expected_version이 지금과 다르면 RL004입니다.
-- 옛 서명(uuid, uuid[], uuid[], integer, integer)과 둘째 인자 형이 달라 호출이 겹치지 않습니다.
create function public.add_match_game(
  p_match_id uuid,
  p_expected_version integer,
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
  perform private.check_game_version(p_match_id, p_expected_version);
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

-- 기권·노쇼 참가자 정하기(랭킹 매치만). 빈 목록이면 모두 지웁니다.
-- p_expected_version이 지금과 다르면 RL004입니다.
create function public.set_match_forfeits(
  p_match_id uuid,
  p_expected_version integer,
  p_forfeit_ids uuid[]
)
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
  perform private.check_game_version(p_match_id, p_expected_version);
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

-- 결과 기록 할 일(홈 배너, 매치 현황). 반환 모양은 옛 함수와 같습니다.
-- 끝난 지 72시간이 안 된 일반·랭킹 매치(확정 전) 중
--   INPUT: 아직 게임도 기권·노쇼도 기록되지 않은 매치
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
      ) and coalesce(cardinality(s.forfeit_ids), 0) = 0 then 'INPUT'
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
-- 6. 권한
-- ===========================================================================

revoke execute on function private.bump_match_game_version() from public, anon, authenticated;
revoke execute on function private.bump_forfeit_version() from public, anon, authenticated;
revoke execute on function private.check_game_version(uuid, integer)
  from public, anon, authenticated;
revoke execute on function private.nicknames_of(uuid[]) from public, anon, authenticated;
revoke execute on function private.confirm_due_match_games(timestamptz)
  from public, anon, authenticated;

-- 확인 없는 옛 서명은 화면에서 부르지 않습니다.
revoke execute on function public.add_match_game(uuid, uuid[], uuid[], integer, integer)
  from public, anon, authenticated;
revoke execute on function public.set_match_forfeits(uuid, uuid[]) from public, anon, authenticated;

revoke execute on function public.get_match_games(uuid) from public, anon;
revoke execute on function public.add_match_game(uuid, integer, uuid[], uuid[], integer, integer)
  from public, anon;
revoke execute on function public.set_match_forfeits(uuid, integer, uuid[]) from public, anon;
revoke execute on function public.list_my_result_tasks() from public, anon;

grant execute on function public.get_match_games(uuid) to authenticated;
grant execute on function public.add_match_game(uuid, integer, uuid[], uuid[], integer, integer)
  to authenticated;
grant execute on function public.set_match_forfeits(uuid, integer, uuid[]) to authenticated;
grant execute on function public.list_my_result_tasks() to authenticated;
