-- 매치 열기(HOME-03, HOME-04)가 쓰는 데이터와 함수입니다.
-- 1) 기본 코트에 주소와 좌표를 채우고, 서울 공공 테니스장을 더합니다.
--    주소와 좌표는 네이버 지도 장소 정보에서 옮겼고, 찾지 못한 코트는 비워 둡니다.
-- 2) 코트 찾기: 이름·주소 검색, 가까운 순 목록, 사용자가 코트 등록하기
-- 3) 매치 열기: 같은 요청을 두 번 보내도 매치가 하나만 생기도록 요청 id를 저장하고,
--    매치와 호스트 참가(확정) 행을 한 번에 만듭니다.

-- ---------------------------------------------------------------------------
-- 1. 코트 기준 데이터
-- ---------------------------------------------------------------------------
update public.courts c
set address = v.address,
    latitude = v.latitude,
    longitude = v.longitude
from (
  values
    ('c0000000-0000-4000-8000-000000000001'::uuid, '서울 서초구 신반포로16길 30', 37.501005, 126.995560),
    ('c0000000-0000-4000-8000-000000000002'::uuid, '서울 중구 장충단로 91', 37.553995, 127.001676),
    ('c0000000-0000-4000-8000-000000000003'::uuid, '서울 마포구 마포나루길 467', 37.552386, 126.899045),
    ('c0000000-0000-4000-8000-000000000004'::uuid, '서울 마포구 상암동 487-324', 37.561282, 126.887675),
    ('c0000000-0000-4000-8000-000000000005'::uuid, '서울 서초구 매헌로 99', 37.473050, 127.036977),
    ('c0000000-0000-4000-8000-000000000006'::uuid, '서울 송파구 올림픽로 424', 37.515450, 127.128439),
    ('c0000000-0000-4000-8000-000000000007'::uuid, '서울 양천구 안양천로 917', 37.527958, 126.877850),
    ('c0000000-0000-4000-8000-000000000009'::uuid, '서울 서초구 잠원로 221-124', 37.520748, 127.012281),
    ('c0000000-0000-4000-8000-000000000010'::uuid, '서울 광진구 자양동 410-1', 37.527309, 127.077850),
    ('c0000000-0000-4000-8000-000000000012'::uuid, '서울 성동구 뚝섬로 273', 37.543070, 127.041800),
    ('c0000000-0000-4000-8000-000000000014'::uuid, '서울 동작구 여의대방로20길 33', 37.495414, 126.918911)
) as v (id, address, latitude, longitude)
where c.id = v.id
  and c.address is null
  and c.latitude is null;

insert into public.courts (id, name, district, address, latitude, longitude) values
  ('c0000000-0000-4000-8000-000000001301', '강서구립 방화 테니스장', '강서구', '서울 강서구 방화동 41-4', 37.583796, 126.817177),
  ('c0000000-0000-4000-8000-000000001302', '마들스포츠타운 테니스장', '노원구', '서울 노원구 덕릉로 460', 37.644165, 127.058311),
  ('c0000000-0000-4000-8000-000000001303', '은평구립 테니스장', '은평구', '서울 은평구 진관1로 40', 37.630723, 126.923325),
  ('c0000000-0000-4000-8000-000000001304', '금천구립 독산 테니스장', '금천구', '서울 금천구 독산동', 37.474433, 126.906961),
  ('c0000000-0000-4000-8000-000000001305', '면목구립 테니스장', '중랑구', '서울 중랑구 면목동 727-94', 37.574504, 127.078854)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 2. 코트 찾기
-- ---------------------------------------------------------------------------

-- 코트 이름·지역·주소에 검색어가 들어간 코트. 띄어쓰기는 무시합니다.
-- 조회 권한(RLS)은 부른 사용자 기준으로 그대로 적용됩니다.
create function public.search_courts(p_query text)
returns table (
  id uuid,
  name text,
  district text,
  address text,
  latitude numeric,
  longitude numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select replace(
      replace(
        replace(replace(btrim(coalesce(p_query, '')), ' ', ''), '\', '\\'),
        '%', '\%'
      ),
      '_', '\_'
    ) as term
  )
  select c.id, c.name, c.district, c.address, c.latitude, c.longitude
  from public.courts c, q
  where q.term <> ''
    and (
      replace(c.name, ' ', '') ilike '%' || q.term || '%' escape '\'
      or c.district ilike '%' || q.term || '%' escape '\'
      or replace(coalesce(c.address, ''), ' ', '') ilike '%' || q.term || '%' escape '\'
    )
  order by
    (replace(c.name, ' ', '') ilike q.term || '%' escape '\') desc,
    c.name
  limit 30;
$$;

revoke execute on function public.search_courts(text) from public, anon;
grant execute on function public.search_courts(text) to authenticated;

-- 내 위치에서 가까운 순으로 코트를 돌려줍니다. 거리는 미터 단위 직선거리입니다.
-- 좌표가 없는 코트는 거리 없이 맨 뒤에 둡니다.
create function public.list_nearby_courts(
  p_latitude numeric,
  p_longitude numeric,
  p_limit integer default 50
)
returns table (
  id uuid,
  name text,
  district text,
  address text,
  latitude numeric,
  longitude numeric,
  distance_m integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    c.id, c.name, c.district, c.address, c.latitude, c.longitude,
    case
      when c.latitude is null or c.longitude is null then null
      else round(
        2 * 6371000 * asin(sqrt(
          power(sin(radians(c.latitude - p_latitude) / 2), 2)
          + cos(radians(p_latitude)) * cos(radians(c.latitude))
            * power(sin(radians(c.longitude - p_longitude) / 2), 2)
        ))
      )::integer
    end as distance_m
  from public.courts c
  where p_latitude between -90 and 90
    and p_longitude between -180 and 180
  order by distance_m asc nulls last, c.name
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

revoke execute on function public.list_nearby_courts(numeric, numeric, integer) from public, anon;
grant execute on function public.list_nearby_courts(numeric, numeric, integer) to authenticated;

-- 찾는 코트가 없을 때 사용자가 코트를 등록합니다.
-- 띄어쓰기를 뺀 이름이 같은 코트가 이미 있으면 새로 만들지 않고 그 코트를 돌려줍니다.
-- 한 사람이 하루에 5곳까지 등록할 수 있습니다.
create function public.register_court(p_name text, p_district text)
returns public.courts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_row public.courts;
begin
  if char_length(v_name) not between 2 and 30 then
    raise exception '코트 이름을 2~30자로 적어 주세요.' using errcode = 'RL006';
  end if;

  select * into v_row
  from public.courts c
  where replace(c.name, ' ', '') = replace(v_name, ' ', '')
  limit 1;
  if v_row.id is not null then
    return v_row;
  end if;

  if (
    select count(*) from public.courts c
    where c.created_by = v_uid and c.created_at > now() - interval '1 day'
  ) >= 5 then
    raise exception '코트는 하루에 5곳까지 등록할 수 있어요.' using errcode = 'RL005';
  end if;

  begin
    insert into public.courts (name, district, created_by)
    values (v_name, p_district, v_uid)
    on conflict (name) do nothing
    returning * into v_row;
  exception when check_violation or not_null_violation then
    raise exception '지역을 다시 골라 주세요.' using errcode = 'RL006';
  end;

  if v_row.id is null then
    select * into v_row from public.courts c where c.name = v_name;
  end if;
  return v_row;
end;
$$;

revoke execute on function public.register_court(text, text) from public, anon;
grant execute on function public.register_court(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. 매치 열기
-- ---------------------------------------------------------------------------
alter table public.matches add column open_request_id uuid;

comment on column public.matches.open_request_id is '매치 열기 요청 id. 같은 요청을 다시 보내면 이미 만든 매치를 돌려줍니다.';

create unique index matches_open_request_id_key
  on public.matches (open_request_id)
  where open_request_id is not null;

-- 매치를 열고 호스트를 확정 참가자로 넣습니다. 만든 매치 id를 돌려줍니다.
-- 모집 인원(p_recruit_male, p_recruit_female)은 호스트를 뺀 인원이고, 합이 정원 - 1이어야 합니다.
-- 권장 NTRP 위쪽이 '4.0+'이면 p_ntrp_max를 null로 보냅니다.
-- 선호 나이대가 비어 있으면 상관없음입니다.
create function public.open_match(
  p_request_id uuid,
  p_court_id uuid,
  p_court_note text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_format text,
  p_is_ranking boolean,
  p_same_gender_only boolean,
  p_recruit_male integer,
  p_recruit_female integer,
  p_ntrp_min numeric,
  p_ntrp_max numeric,
  p_preferred_age_groups text[],
  p_fee_per_person integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_host public.player_profiles;
  v_existing public.matches;
  v_capacity integer;
  v_male integer;
  v_female integer;
  v_type text;
  v_note text := nullif(btrim(coalesce(p_court_note, '')), '');
  v_same_gender boolean := coalesce(p_same_gender_only, false);
  v_ages text[];
  v_match_id uuid;
begin
  perform private.settle_due_items();
  v_uid := private.current_user_id();

  if p_request_id is not null then
    select * into v_existing from public.matches m where m.open_request_id = p_request_id;
    if v_existing.id is not null then
      if v_existing.host_id <> v_uid then
        raise exception '매치를 다시 열어 주세요.' using errcode = 'RL007';
      end if;
      return v_existing.id;
    end if;
  end if;

  select * into v_host from public.player_profiles pp where pp.user_id = v_uid;
  if v_host.user_id is null or not v_host.onboarding_completed or v_host.gender is null then
    raise exception '매치를 열려면 먼저 프로필을 완성해 주세요.' using errcode = 'RL001';
  end if;

  if p_format is null or p_format not in ('SINGLES', 'RALLY', 'DOUBLES', 'MIXED_DOUBLES') then
    raise exception '매치 유형을 다시 골라 주세요.' using errcode = 'RL006';
  end if;
  if coalesce(p_is_ranking, false) and p_format = 'RALLY' then
    raise exception '랠리는 랭킹 매치로 열 수 없어요.' using errcode = 'RL006';
  end if;

  if p_court_id is null or not exists (select 1 from public.courts c where c.id = p_court_id) then
    raise exception '코트를 다시 골라 주세요.' using errcode = 'RL006';
  end if;
  if char_length(v_note) > 20 then
    raise exception '코트 번호는 20자까지 적을 수 있어요.' using errcode = 'RL006';
  end if;

  if p_starts_at is null or p_ends_at is null then
    raise exception '이용 시간을 골라 주세요.' using errcode = 'RL006';
  end if;
  if p_starts_at <= now() then
    raise exception '선택한 시간이 지났어요. 다른 시간을 선택해주세요.' using errcode = 'RL003';
  end if;
  if p_ends_at <= p_starts_at or p_ends_at - p_starts_at > interval '24 hours' then
    raise exception '이용 시간을 다시 확인해 주세요.' using errcode = 'RL006';
  end if;
  if p_starts_at > now() + interval '15 days' then
    raise exception '2주 안의 날짜만 고를 수 있어요.' using errcode = 'RL006';
  end if;

  if p_fee_per_person is null or p_fee_per_person not between 0 and 100000 then
    raise exception '참가비는 0원에서 100,000원 사이로 적어 주세요.' using errcode = 'RL006';
  end if;

  v_capacity := private.capacity_for(p_format);
  if p_recruit_male is null or p_recruit_female is null
    or p_recruit_male < 0 or p_recruit_female < 0
    or p_recruit_male + p_recruit_female <> v_capacity - 1 then
    raise exception '모집 인원을 다시 확인해 주세요.' using errcode = 'RL006';
  end if;
  v_male := p_recruit_male + case when v_host.gender = 'MALE' then 1 else 0 end;
  v_female := p_recruit_female + case when v_host.gender = 'FEMALE' then 1 else 0 end;
  if p_format = 'MIXED_DOUBLES' and (v_male <> 2 or v_female <> 2) then
    raise exception '혼합복식은 남자 2명, 여자 2명이 함께해요.' using errcode = 'RL006';
  end if;
  if v_same_gender then
    if p_format = 'MIXED_DOUBLES' then
      raise exception '혼합복식은 동성만 모집할 수 없어요.' using errcode = 'RL006';
    end if;
    if (v_host.gender = 'MALE' and p_recruit_female > 0)
      or (v_host.gender = 'FEMALE' and p_recruit_male > 0) then
      raise exception '동성만 모집할 때는 다른 성별 인원을 0명으로 해 주세요.' using errcode = 'RL006';
    end if;
  end if;

  if p_ntrp_min is null
    or p_ntrp_min not between 1.0 and 4.0
    or p_ntrp_min * 2 <> floor(p_ntrp_min * 2)
    or (p_ntrp_max is not null and (
      p_ntrp_max not between p_ntrp_min and 4.0
      or p_ntrp_max * 2 <> floor(p_ntrp_max * 2)
    )) then
    raise exception '권장 NTRP를 다시 골라 주세요.' using errcode = 'RL006';
  end if;

  v_ages := array(
    select distinct x from unnest(coalesce(p_preferred_age_groups, '{}')) as t(x) order by x
  );

  if private.has_match_between(v_uid, p_starts_at, p_ends_at) then
    raise exception '같은 시간에 잡힌 매치가 있어요.' using errcode = 'RL007';
  end if;

  v_type := case
    when p_format = 'RALLY' then 'RALLY'
    when coalesce(p_is_ranking, false) then 'RANKING'
    else 'GENERAL'
  end;

  begin
    insert into public.matches (
      host_id, match_type, format, starts_at, ends_at, court_id, court_note,
      fee_per_person, capacity, ntrp_min, ntrp_max, status, origin,
      same_gender_only, recruit_male, recruit_female, preferred_age_groups,
      recruit_closes_at, open_request_id
    )
    values (
      v_uid, v_type, p_format, p_starts_at, p_ends_at, p_court_id, v_note,
      p_fee_per_person, v_capacity, p_ntrp_min, p_ntrp_max, 'OPEN', 'HOST',
      v_same_gender, p_recruit_male, p_recruit_female, v_ages,
      null, p_request_id
    )
    returning id into v_match_id;
  exception
    when unique_violation then
      select * into v_existing from public.matches m where m.open_request_id = p_request_id;
      if v_existing.id is not null and v_existing.host_id = v_uid then
        return v_existing.id;
      end if;
      raise exception '매치를 다시 열어 주세요.' using errcode = 'RL007';
    when check_violation then
      raise exception '고를 수 없는 값이 있어요. 다시 골라 주세요.' using errcode = 'RL006';
  end;

  insert into public.match_participants (match_id, user_id, status, source, status_changed_at)
  values (v_match_id, v_uid, 'CONFIRMED', 'HOST', now());

  return v_match_id;
end;
$$;

revoke execute on function public.open_match(
  uuid, uuid, text, timestamptz, timestamptz, text, boolean, boolean,
  integer, integer, numeric, numeric, text[], integer
) from public, anon;
grant execute on function public.open_match(
  uuid, uuid, text, timestamptz, timestamptz, text, boolean, boolean,
  integer, integer, numeric, numeric, text[], integer
) to authenticated;
