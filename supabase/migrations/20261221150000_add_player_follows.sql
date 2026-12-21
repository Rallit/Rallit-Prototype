-- 관심 플레이어(팔로우)
--
-- 랭킹 화면의 '관심 플레이어' 줄과 '관심 플레이어 전체보기' 화면이 씁니다.
-- - public.player_follows: 내가 관심 플레이어로 고른 사람. 본인 행만 보고, 넣고, 지웁니다.
-- - public.list_followed_players(): 내 관심 플레이어와 이번 달 순위·포인트·연승을 돌려줍니다.
--   순위는 ranking_points 기록만 더하는 private.ranking_with_change를 그대로 씁니다.

-- follower_id는 비워 두면 로그인한 본인 id가 들어갑니다.
create table public.player_follows (
  follower_id uuid not null default auth.uid()
    references public.player_profiles (user_id) on delete cascade,
  followee_id uuid not null references public.player_profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  constraint player_follows_not_self check (follower_id <> followee_id)
);

create index player_follows_followee_id_idx on public.player_follows (followee_id);

alter table public.player_follows enable row level security;

create policy "본인 관심 플레이어 조회"
  on public.player_follows
  for select
  to authenticated
  using ((select auth.uid()) = follower_id);

create policy "본인 관심 플레이어 추가"
  on public.player_follows
  for insert
  to authenticated
  with check ((select auth.uid()) = follower_id);

create policy "본인 관심 플레이어 해제"
  on public.player_follows
  for delete
  to authenticated
  using ((select auth.uid()) = follower_id);

revoke all on public.player_follows from anon, authenticated;
grant select, insert, delete on public.player_follows to authenticated;

-- 내 관심 플레이어 목록. 이번 달(서울 기준) 순위, 포인트, 전적과 최근 연승 수를 함께 돌려줍니다.
-- 이번 달 경기가 없는 사람은 points_rank가 null이고 포인트·전적은 0입니다.
create function public.list_followed_players()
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
  rank_change integer,
  win_streak integer,
  followed_at timestamptz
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
  with mine as (
    select f.followee_id, f.created_at
    from public.player_follows f
    where f.follower_id = v_uid
  ),
  month_rank as (
    select r.*
    from private.ranking_with_change('MONTH', 0) r
    where r.user_id in (select m.followee_id from mine m)
  ),
  recent as (
    select
      rp.user_id,
      rp.outcome,
      row_number() over (
        partition by rp.user_id
        order by rp.played_at desc, rp.recorded_at desc
      ) as n
    from public.ranking_points rp
    where rp.user_id in (select m.followee_id from mine m)
      and rp.outcome <> 'PARTICIPATION'
  ),
  streak as (
    select
      r.user_id,
      coalesce(
        min(r.n) filter (where r.outcome not in ('WIN', 'RETIRE_WIN')) - 1,
        max(r.n)
      )::integer as win_streak
    from recent r
    group by r.user_id
  )
  select
    pp.user_id,
    pp.nickname,
    pp.ntrp,
    pp.tennis_started_on,
    coalesce(mr.points, 0),
    coalesce(mr.wins, 0),
    coalesce(mr.losses, 0),
    coalesce(mr.matches, 0),
    mr.points_rank,
    mr.previous_points_rank - mr.points_rank,
    coalesce(s.win_streak, 0),
    m.created_at
  from mine m
  join public.player_profiles pp on pp.user_id = m.followee_id
  left join month_rank mr on mr.user_id = m.followee_id
  left join streak s on s.user_id = m.followee_id
  order by mr.points_rank nulls last, pp.nickname;
end;
$$;

revoke execute on function public.list_followed_players() from public, anon;
grant execute on function public.list_followed_players() to authenticated;
