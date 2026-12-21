-- 홈(HOME-01) 매치 찾기 필터를 사용자별로 저장합니다.
-- 1) home_filters: 마지막으로 적용한 필터(정렬, 날짜, 시간, 지역, 매치 유형, 동성만, NTRP, 랭킹매치)
-- 2) home_favorite_districts: 주 활동지역 시트의 즐겨찾기 지역(별)
-- 3) home_saved_time_ranges: 일시 시트의 [설정 저장]으로 저장한 시간대
-- 세 테이블 모두 본인 행만 읽고 쓸 수 있습니다. 다른 사용자에게 보이지 않습니다.

-- ---------------------------------------------------------------------------
-- 1. 마지막으로 적용한 필터
-- ---------------------------------------------------------------------------
create table public.home_filters (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  -- 정렬: RECOMMENDED 추천순, EARLIEST 가장 빠른 매치순
  sort text not null default 'RECOMMENDED' check (sort in ('RECOMMENDED', 'EARLIEST')),
  -- 고른 날짜(서울 날짜). 비어 있으면 날짜 조건 없음
  dates date[] not null default '{}' check (cardinality(dates) <= 62),
  -- 시간 범위(서울 시각, 시 단위). 둘 다 비어 있으면 시간 조건 없음
  start_hour smallint check (start_hour between 0 and 23),
  end_hour smallint check (end_hour between 1 and 24),
  districts text[] not null default '{}' check (
    cardinality(districts) <= 3
    and districts <@ array[
      '강남구', '강동구', '강북구', '강서구', '관악구', '광진구', '구로구', '금천구',
      '노원구', '도봉구', '동대문구', '동작구', '마포구', '서대문구', '서초구', '성동구',
      '성북구', '송파구', '양천구', '영등포구', '용산구', '은평구', '종로구', '중구', '중랑구'
    ]::text[]
  ),
  formats text[] not null default '{}' check (
    formats <@ array['SINGLES', 'RALLY', 'DOUBLES', 'MIXED_DOUBLES']::text[]
  ),
  same_gender_only boolean not null default false,
  -- 희망 플레이어 실력(NTRP) 범위. 둘 다 비어 있으면 실력 조건 없음
  ntrp_min numeric(2, 1) check (ntrp_min between 1.0 and 4.0),
  ntrp_max numeric(2, 1) check (ntrp_max between 1.0 and 4.0),
  ranking_only boolean not null default false,
  updated_at timestamptz not null default now(),
  check ((start_hour is null) = (end_hour is null)),
  check (start_hour is null or start_hour < end_hour),
  check (ntrp_min is null or ntrp_max is null or ntrp_min <= ntrp_max)
);

comment on table public.home_filters is '홈 매치 찾기에서 마지막으로 적용한 필터(사용자별 한 행)';

alter table public.home_filters enable row level security;

create policy "본인 필터 조회" on public.home_filters
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "본인 필터 저장" on public.home_filters
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "본인 필터 수정" on public.home_filters
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.home_filters from anon, authenticated;
grant select, insert, update on public.home_filters to authenticated;

-- ---------------------------------------------------------------------------
-- 2. 즐겨찾기 지역
-- ---------------------------------------------------------------------------
create table public.home_favorite_districts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  district text not null check (
    district = any (array[
      '강남구', '강동구', '강북구', '강서구', '관악구', '광진구', '구로구', '금천구',
      '노원구', '도봉구', '동대문구', '동작구', '마포구', '서대문구', '서초구', '성동구',
      '성북구', '송파구', '양천구', '영등포구', '용산구', '은평구', '종로구', '중구', '중랑구'
    ]::text[])
  ),
  created_at timestamptz not null default now(),
  primary key (user_id, district)
);

comment on table public.home_favorite_districts is '주 활동지역 시트에서 별을 누른 즐겨찾기 지역';

alter table public.home_favorite_districts enable row level security;

create policy "본인 즐겨찾기 조회" on public.home_favorite_districts
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "본인 즐겨찾기 추가" on public.home_favorite_districts
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "본인 즐겨찾기 빼기" on public.home_favorite_districts
  for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.home_favorite_districts from anon, authenticated;
grant select, insert, delete on public.home_favorite_districts to authenticated;

-- ---------------------------------------------------------------------------
-- 3. 저장한 시간대
-- ---------------------------------------------------------------------------
create table public.home_saved_time_ranges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  start_hour smallint not null check (start_hour between 0 and 23),
  end_hour smallint not null check (end_hour between 1 and 24),
  created_at timestamptz not null default now(),
  check (start_hour < end_hour),
  unique (user_id, start_hour, end_hour)
);

create index home_saved_time_ranges_user_idx
  on public.home_saved_time_ranges (user_id, created_at);

comment on table public.home_saved_time_ranges is '일시 시트의 [설정 저장]으로 저장한 시간대. 화면에서 5개까지 남깁니다.';

alter table public.home_saved_time_ranges enable row level security;

create policy "본인 시간대 조회" on public.home_saved_time_ranges
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "본인 시간대 추가" on public.home_saved_time_ranges
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "본인 시간대 빼기" on public.home_saved_time_ranges
  for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.home_saved_time_ranges from anon, authenticated;
grant select, insert, delete on public.home_saved_time_ranges to authenticated;
