-- 홈(HOME-01) 매치 찾기 목록을 DB에서 거르고 정렬해 조금씩 돌려줍니다(무한 스크롤).
-- 지금까지는 화면이 전체 목록을 받아 거르고 정렬했습니다. 옛 화면은 match_cards를 그대로 읽으므로 영향이 없습니다.
--
-- 추천순: ① 코트가 내 활동 지역 ② 모집 NTRP 범위에 내 NTRP가 들어감 ③ 시작이 빠름 ④ 매치 id
--   활동 지역이 없으면 모두 같은 값이라 ②부터 비교합니다. NTRP를 정하지 않은 매치는 앞세우지 않습니다.
-- 가장 빠른 순: 시작이 빠름, 매치 id
-- 온보딩에서 고른 선호는 순서(①②)에만 쓰고 목록을 거르지 않습니다.

create or replace function public.list_home_matches(
  p_sort text default 'RECOMMENDED',
  p_dates date[] default '{}',
  p_start_hour integer default null,
  p_end_hour integer default null,
  p_districts text[] default '{}',
  p_formats text[] default '{}',
  p_same_gender_only boolean default false,
  p_ntrp_min numeric default null,
  p_ntrp_max numeric default null,
  p_ranking_only boolean default false,
  -- 앞에서 받은 마지막 매치. 그 뒤부터 돌려줍니다. 목록이 그사이 바뀌어도 건너뛰거나 겹치지 않습니다.
  p_after uuid default null,
  p_limit integer default 10
)
returns setof public.match_cards
language sql
stable
set search_path = ''
as $$
  with me as (
    select pp.gender, pp.ntrp_value, pp.activity_districts
    from public.player_profiles pp
    where pp.user_id = (select auth.uid())
  ),
  cards as (
    select
      mc as card,
      mc.id,
      mc.starts_at,
      case
        when p_sort = 'EARLIEST' then 0
        when mc.court_district = any (me.activity_districts) then 0
        else 1
      end as area_rank,
      case
        when p_sort = 'EARLIEST' then 0
        when (mc.ntrp_min is not null or mc.ntrp_max is not null)
          and me.ntrp_value >= coalesce(mc.ntrp_min, 1.0)
          and me.ntrp_value <= coalesce(mc.ntrp_max, 4.0) then 0
        else 1
      end as ntrp_rank
    from public.match_cards mc
    left join me on true
    cross join lateral (
      select
        mc.starts_at at time zone 'Asia/Seoul' as starts_local,
        mc.ends_at at time zone 'Asia/Seoul' as ends_local
    ) t
    where mc.id = p_after
      or (
        -- 공개 모집 중이고 자리가 남은 앞으로의 매치. 내가 연 매치는 뺍니다.
        mc.origin = 'HOST'
        and mc.match_state = 'RECRUITING'
        and mc.host_id <> (select auth.uid())
        and mc.starts_at > now()
        and mc.recruit_closes_at > now()
        and mc.active_count < mc.capacity
        and (
          coalesce(cardinality(p_dates), 0) = 0
          or t.starts_local::date = any (p_dates)
        )
        -- 시작이 from 이후, 끝이 to 이전(경계 포함). 24시는 시작한 날의 다음 날 자정입니다.
        and (
          p_start_hour is null
          or t.starts_local
            >= date_trunc('day', t.starts_local) + make_interval(hours => p_start_hour)
        )
        and (
          p_end_hour is null
          or t.ends_local
            <= date_trunc('day', t.starts_local) + make_interval(hours => p_end_hour)
        )
        and (
          coalesce(cardinality(p_districts), 0) = 0
          or mc.court_district = any (p_districts)
        )
        and (
          coalesce(cardinality(p_formats), 0) = 0
          or mc.format = any (p_formats)
        )
        -- 동성만: 나와 같은 성별의 호스트가 동성만 모집하는 매치
        and (
          not coalesce(p_same_gender_only, false)
          or (mc.same_gender_only and mc.host_gender = me.gender)
        )
        -- NTRP: 범위가 겹치면 포함합니다. 정하지 않은 매치도 포함합니다.
        and coalesce(mc.ntrp_min, 1.0) <= coalesce(p_ntrp_max, 4.0)
        and coalesce(mc.ntrp_max, 4.0) >= coalesce(p_ntrp_min, 1.0)
        and (
          not coalesce(p_ranking_only, false)
          or mc.match_type = 'RANKING'
        )
      )
  )
  select (c.card).*
  from cards c
  where c.id is distinct from p_after
    and (
      p_after is null
      or (c.area_rank, c.ntrp_rank, c.starts_at, c.id) > (
        select l.area_rank, l.ntrp_rank, l.starts_at, l.id
        from cards l
        where l.id = p_after
      )
    )
  order by c.area_rank, c.ntrp_rank, c.starts_at, c.id
  limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$;

comment on function public.list_home_matches(
  text, date[], integer, integer, text[], text[], boolean, numeric, numeric, boolean, uuid, integer
) is '홈 매치 찾기: 필터와 정렬을 적용한 공개 모집 매치를 p_after 다음부터 p_limit개 돌려줍니다.';

revoke execute on function public.list_home_matches(
  text, date[], integer, integer, text[], text[], boolean, numeric, numeric, boolean, uuid, integer
) from public, anon;
grant execute on function public.list_home_matches(
  text, date[], integer, integer, text[], text[], boolean, numeric, numeric, boolean, uuid, integer
) to authenticated;

-- 조건 시트의 [이전 설정 불러오기]: 조건 칼럼은 마지막으로 적용한 "비어 있지 않은" 조건을 기억합니다.
-- 홈에 들어올 때 저절로 적용하지 않고, 버튼을 눌렀을 때만 시트에 채웁니다.
comment on column public.home_filters.formats is
  '조건 시트에서 마지막으로 적용한 매치 유형. 홈에 들어올 때 적용하지 않고 [이전 설정 불러오기]에만 씁니다.';
comment on column public.home_filters.same_gender_only is
  '조건 시트에서 마지막으로 적용한 동성만. [이전 설정 불러오기]에만 씁니다.';
comment on column public.home_filters.ntrp_min is
  '조건 시트에서 마지막으로 적용한 최소 NTRP. [이전 설정 불러오기]에만 씁니다.';
comment on column public.home_filters.ntrp_max is
  '조건 시트에서 마지막으로 적용한 최대 NTRP. [이전 설정 불러오기]에만 씁니다.';
