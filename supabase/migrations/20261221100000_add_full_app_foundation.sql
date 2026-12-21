-- 전체 앱(Figma 화면 전부) 구현의 공통 기반입니다.
-- 1) 공개 프로필에 성별·연령대 사본과 동성 매치 선호를 더합니다.
--    Figma 프로필 카드("여성, 20대")와 동성 매치 조건을 다른 사용자에게 보여 주려면 필요합니다.
-- 2) 선호 시간대를 Figma의 4종(평일 오전/평일 오후/주말 오전/주말 오후)으로 바꿉니다.
-- 3) 매치에 모집 조건(동성만, 남녀 모집 인원, 선호 나이대), 모집 마감, 취소 사유를 더합니다.
-- 4) 코트에 주소와 좌표, 사용자가 등록한 코트 정보를 더합니다.
-- 5) match_cards 뷰에 새 칼럼을 붙이고, 선호 정보를 한 번에 저장하는 함수를 만듭니다.

-- ---------------------------------------------------------------------------
-- 1. 공개 프로필: 성별, 연령대, 동성 매치 선호
-- ---------------------------------------------------------------------------
alter table public.player_profiles
  add column gender text check (gender in ('MALE', 'FEMALE')),
  add column age_group text check (
    age_group in ('TEENS', 'TWENTIES', 'THIRTIES', 'FORTIES', 'FIFTIES', 'SIXTIES_OR_OLDER')
  ),
  add column same_gender_only boolean not null default false;

comment on column public.player_profiles.gender is '성별 사본(profiles.gender). 프로필 카드와 동성 매치 조건에 씁니다.';
comment on column public.player_profiles.age_group is '연령대 사본(profiles.age_group). 프로필 카드와 선호 나이대 조건에 씁니다.';
comment on column public.player_profiles.same_gender_only is '선호 매치: 동성만';

create or replace function private.sync_player_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.player_profiles (
    user_id, nickname, ntrp, tennis_started_on, onboarding_completed, gender, age_group
  )
  values (
    new.id, new.nickname, new.ntrp, new.tennis_started_on, new.onboarding_completed,
    new.gender, new.age_group
  )
  on conflict (user_id) do update
    set nickname = excluded.nickname,
        ntrp = excluded.ntrp,
        tennis_started_on = excluded.tennis_started_on,
        onboarding_completed = excluded.onboarding_completed,
        gender = excluded.gender,
        age_group = excluded.age_group,
        updated_at = now();
  return new;
end;
$$;

revoke execute on function private.sync_player_profile() from public, anon, authenticated;

-- 기존 트리거(on_profile_saved)는 닉네임·NTRP·구력·온보딩이 바뀔 때만 돕니다.
-- 성별·연령대가 바뀔 때도 사본을 맞추도록 트리거를 하나 더 둡니다.
create trigger on_profile_public_fields_saved
  after update of gender, age_group
  on public.profiles
  for each row execute function private.sync_player_profile();

update public.player_profiles pp
set gender = p.gender,
    age_group = p.age_group
from public.profiles p
where p.id = pp.user_id
  and (pp.gender is distinct from p.gender or pp.age_group is distinct from p.age_group);

-- ---------------------------------------------------------------------------
-- 2. 선호 시간대: 평일 낮/저녁 → 평일 오전/오후
-- ---------------------------------------------------------------------------
alter table public.player_profiles
  drop constraint player_profiles_preferred_time_slots_check;

update public.player_profiles
set preferred_time_slots = array(
  select distinct case s
    when 'WEEKDAY_DAY' then 'WEEKDAY_MORNING'
    when 'WEEKDAY_EVENING' then 'WEEKDAY_AFTERNOON'
    else s
  end
  from unnest(preferred_time_slots) as t(s)
)
where preferred_time_slots && array['WEEKDAY_DAY', 'WEEKDAY_EVENING']::text[];

alter table public.player_profiles
  add constraint player_profiles_preferred_time_slots_check check (
    preferred_time_slots <@ array[
      'WEEKDAY_MORNING', 'WEEKDAY_AFTERNOON', 'WEEKEND_MORNING', 'WEEKEND_AFTERNOON'
    ]::text[]
  );

-- ---------------------------------------------------------------------------
-- 3. 매치: 모집 조건, 모집 마감, 취소 사유
-- ---------------------------------------------------------------------------
alter table public.matches
  add column same_gender_only boolean not null default false,
  add column recruit_male integer check (recruit_male between 0 and 7),
  add column recruit_female integer check (recruit_female between 0 and 7),
  add column preferred_age_groups text[] not null default '{}' check (
    preferred_age_groups <@ array[
      'TEENS', 'TWENTIES', 'THIRTIES', 'FORTIES', 'FIFTIES', 'SIXTIES_OR_OLDER'
    ]::text[]
  ),
  add column recruit_closes_at timestamptz,
  add column cancel_reason text check (
    cancel_reason in ('WEATHER', 'COURT_CHANGED', 'NOT_ENOUGH_PLAYERS', 'PERSONAL', 'OTHER')
  ),
  add column cancel_reason_detail text check (char_length(cancel_reason_detail) <= 100),
  add column canceled_at timestamptz;

comment on column public.matches.same_gender_only is '모집 조건: 동성만(호스트와 같은 성별만 신청 가능)';
comment on column public.matches.recruit_male is '모집 인원(남자). 없으면 성별 구분 없이 정원만 봅니다.';
comment on column public.matches.recruit_female is '모집 인원(여자). 없으면 성별 구분 없이 정원만 봅니다.';
comment on column public.matches.preferred_age_groups is '선호 나이대. 비어 있으면 상관없음';
comment on column public.matches.recruit_closes_at is '모집 마감 시각. 없으면 시작 시각';
comment on column public.matches.cancel_reason is '취소 사유: 날씨 문제, 코트 예약 취소 또는 변경, 인원 부족, 개인 일정 또는 부상, 기타(직접 입력)';
comment on column public.matches.cancel_reason_detail is '취소 사유 직접 입력(100자 이내)';
comment on column public.matches.canceled_at is '취소한 시각';

-- ---------------------------------------------------------------------------
-- 4. 코트: 주소, 좌표, 사용자 등록
-- ---------------------------------------------------------------------------
alter table public.courts
  add column address text,
  add column latitude numeric(9, 6),
  add column longitude numeric(9, 6),
  add column kakao_place_id text unique,
  add column created_by uuid references public.profiles (id) on delete set null;

comment on column public.courts.address is '도로명 주소';
comment on column public.courts.kakao_place_id is '카카오 장소 id(코트 찾기로 등록한 코트)';
comment on column public.courts.created_by is '매치를 열면서 코트를 등록한 사용자. 기본 코트는 비어 있습니다.';

-- ---------------------------------------------------------------------------
-- 5. 매치 카드 뷰: 새 칼럼을 뒤에 붙입니다(기존 칼럼 순서는 그대로).
-- ---------------------------------------------------------------------------
create or replace view public.match_cards
with (security_invoker = true)
as
select
  m.id,
  m.host_id,
  hp.nickname as host_nickname,
  m.match_type,
  m.format,
  m.starts_at,
  m.ends_at,
  m.court_id,
  c.name as court_name,
  c.district as court_district,
  m.court_note,
  m.fee_per_person,
  m.capacity,
  m.ntrp_min,
  m.ntrp_max,
  m.status,
  m.origin,
  coalesce(p.confirmed_count, 0) as confirmed_count,
  coalesce(p.active_count, 0) as active_count,
  case
    when m.status = 'CANCELED' then 'CANCELED'
    when m.ends_at <= now() then 'FINISHED'
    when coalesce(p.confirmed_count, 0) >= m.capacity then 'CONFIRMED'
    when m.starts_at <= now() then 'CLOSED'
    else 'RECRUITING'
  end as match_state,
  m.created_at,
  hp.gender as host_gender,
  m.same_gender_only,
  m.recruit_male,
  m.recruit_female,
  m.preferred_age_groups,
  coalesce(m.recruit_closes_at, m.starts_at) as recruit_closes_at,
  m.cancel_reason,
  m.cancel_reason_detail,
  m.canceled_at,
  c.address as court_address,
  c.latitude as court_latitude,
  c.longitude as court_longitude
from public.matches m
join public.courts c on c.id = m.court_id
join public.player_profiles hp on hp.user_id = m.host_id
left join lateral (
  select
    (count(*) filter (where mp.status = 'CONFIRMED'))::integer as confirmed_count,
    (
      count(*) filter (
        where mp.status = 'CONFIRMED'
          or (mp.status = 'PAYMENT_PENDING' and mp.payment_due_at > now())
      )
    )::integer as active_count
  from public.match_participants mp
  where mp.match_id = m.id
) p on true;

comment on view public.match_cards is '매치 카드: 코트, 호스트 닉네임·성별, 참가 인원, 화면 상태, 모집 조건을 붙인 매치.';

revoke all on public.match_cards from anon, authenticated;
grant select on public.match_cards to authenticated;

-- ---------------------------------------------------------------------------
-- 6. 선호 정보 저장: 온보딩 3단계(선호하는 매칭)와 프로필 수정에서 씁니다.
--    p_accepts_proposals가 null이면 지금 값을 그대로 둡니다.
-- ---------------------------------------------------------------------------
create function public.save_player_preferences(
  p_activity_districts text[],
  p_preferred_time_slots text[],
  p_preferred_formats text[],
  p_same_gender_only boolean,
  p_accepts_proposals boolean default null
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
  if coalesce(cardinality(p_activity_districts), 0) > 3 then
    raise exception '활동 지역은 3개까지 고를 수 있어요.' using errcode = 'RL006';
  end if;

  begin
    update public.player_profiles
    set activity_districts = array(
          select distinct x from unnest(coalesce(p_activity_districts, '{}')) as t(x)
        ),
        preferred_time_slots = array(
          select distinct x from unnest(coalesce(p_preferred_time_slots, '{}')) as t(x)
        ),
        preferred_formats = array(
          select distinct x from unnest(coalesce(p_preferred_formats, '{}')) as t(x)
        ),
        same_gender_only = coalesce(p_same_gender_only, false),
        accepts_proposals = coalesce(p_accepts_proposals, accepts_proposals),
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

revoke execute on function public.save_player_preferences(text[], text[], text[], boolean, boolean)
  from public, anon;
grant execute on function public.save_player_preferences(text[], text[], text[], boolean, boolean)
  to authenticated;

-- ---------------------------------------------------------------------------
-- 7. 봇의 경기 제안: 새 시간대 값으로 시각을 고릅니다.
--    (20261130031500_polish_mock_bot.sql의 bot_send_offer와 같고 시간대 값만 바꿨습니다.)
-- ---------------------------------------------------------------------------
create or replace function private.bot_send_offer(p_user_id uuid, p_send_at timestamptz)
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
  v_formats text[];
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
    else array['WEEKDAY_MORNING', 'WEEKDAY_AFTERNOON', 'WEEKEND_MORNING', 'WEEKEND_AFTERNOON']
  end;

  -- 사용자 활동 지역의 코트. 없으면 그날 제안을 건너뜁니다.
  select c.id into v_court from public.courts c
  where c.district = any (v_me.activity_districts)
  order by md5(v_key || c.id) limit 1;
  if v_court is null then
    insert into private.bot_offer_skips (user_id, day, reason)
    values (p_user_id, v_today, 'no_court')
    on conflict (user_id, day) do nothing;
    return null;
  end if;

  -- 내일부터 7일 중 키로 정한 날부터 보며, 선호 시간대가 있는 첫날을 고릅니다.
  v_offset := floor(private.seed_rand(v_key || ':day') * 7)::integer;
  for i in 0..6 loop
    v_day := v_today + 1 + ((v_offset + i) % 7);
    select array_agg(s order by s) into v_options
    from unnest(v_slots) as t(s)
    where case
      when extract(isodow from v_day) >= 6 then s in ('WEEKEND_MORNING', 'WEEKEND_AFTERNOON')
      else s in ('WEEKDAY_MORNING', 'WEEKDAY_AFTERNOON')
    end;
    exit when coalesce(cardinality(v_options), 0) > 0;
  end loop;
  if coalesce(cardinality(v_options), 0) = 0 then
    insert into private.bot_offer_skips (user_id, day, reason)
    values (p_user_id, v_today, 'no_time_slot')
    on conflict (user_id, day) do nothing;
    return null;
  end if;
  v_slot := v_options[1 + floor(private.seed_rand(v_key || ':slot') * cardinality(v_options))::integer];
  v_hours := case v_slot
    when 'WEEKDAY_MORNING' then array[7, 9, 10]
    when 'WEEKDAY_AFTERNOON' then array[14, 16, 19, 20]
    when 'WEEKEND_MORNING' then array[7, 9, 10]
    else array[13, 15]
  end;
  v_hour := v_hours[1 + floor(private.seed_rand(v_key || ':hour') * cardinality(v_hours))::integer];
  v_start := (v_day + make_time(v_hour, 0, 0)) at time zone 'Asia/Seoul';

  select array_agg(f order by f) into v_formats
  from unnest(v_me.preferred_formats) as t(f)
  where f in ('SINGLES', 'RALLY');
  v_format := case
    when coalesce(cardinality(v_formats), 0) > 0 then
      v_formats[1 + floor(private.seed_rand(v_key || ':format') * cardinality(v_formats))::integer]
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
    insert into private.bot_offer_skips (user_id, day, reason)
    values (p_user_id, v_today, 'no_sender')
    on conflict (user_id, day) do nothing;
    return null;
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
