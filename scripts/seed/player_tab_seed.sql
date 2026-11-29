-- 플레이어 탭 시드 데이터: 가짜 플레이어 40명과 경기 기록
--
-- migration이 아닙니다. Supabase 대시보드 > SQL Editor에 붙여 넣고 실행합니다.
-- supabase/migrations의 플레이어 탭 migration(20261129230000, 20261129230100)이 먼저 적용돼 있어야 합니다.
--
-- 여러 번 실행해도 됩니다. 고정 id와 on conflict로 이미 있는 행은 건너뜁니다.
-- 경기는 날짜별로 만들고 이미 만든 날은 건너뛰므로, 며칠 뒤 다시 실행하면 그사이 지나간 날의 경기와
-- 앞으로 2주의 열린 매치가 더해져 '이번 주' 순위가 다시 채워집니다.
--
-- 가짜 플레이어는 로그인할 수 없는 계정입니다(비밀번호 없음, 이메일 미인증, 쓸 수 없는 도메인).
-- 이메일은 seed-player-NN@seed.rallit.invalid, id는 5eed0000-0000-4000-8000-0000000000NN입니다.
-- 닉네임, 성별, 연령대는 모두 지어낸 값입니다.

begin;

create temporary table seed_players (
  n integer primary key,
  nickname text not null,
  gender text not null,
  age_group text not null,
  started_on date not null,
  ntrp text not null,
  districts text[] not null,
  time_slots text[] not null,
  formats text[] not null,
  -- 경기 제안 받기
  accepts boolean not null,
  -- 프로필 완성 화면을 저장했는지
  completed boolean not null,
  -- 경기에 얼마나 자주 나오는지(1~5)
  weight integer not null
) on commit drop;

insert into seed_players values
  (1, '하린', 'FEMALE', 'THIRTIES', '2021-03-01', '3.5', '{마포구,서대문구}', '{WEEKDAY_EVENING,WEEKEND_MORNING}', '{SINGLES,DOUBLES}', true, true, 5),
  (2, '민준', 'MALE', 'THIRTIES', '2022-05-01', '3.0', '{마포구}', '{WEEKDAY_EVENING}', '{SINGLES}', true, true, 5),
  (3, '지우', 'FEMALE', 'TWENTIES', '2022-09-01', '3.0', '{서초구,강남구}', '{WEEKEND_MORNING,WEEKEND_AFTERNOON}', '{SINGLES,RALLY}', true, true, 4),
  (4, '서아', 'FEMALE', 'TWENTIES', '2023-04-01', '2.5', '{마포구,용산구}', '{WEEKDAY_EVENING,WEEKEND_AFTERNOON}', '{SINGLES,RALLY}', true, true, 4),
  (5, '예준', 'MALE', 'THIRTIES', '2022-02-01', '3.0', '{송파구,강동구}', '{WEEKEND_MORNING}', '{SINGLES,DOUBLES}', true, true, 4),
  (6, '수아', 'FEMALE', 'THIRTIES', '2023-06-01', '3.0', '{서대문구,마포구}', '{WEEKDAY_DAY,WEEKEND_MORNING}', '{DOUBLES,MIXED_DOUBLES}', true, true, 3),
  (7, '도윤', 'MALE', 'TWENTIES', '2023-08-01', '3.0', '{마포구}', '{WEEKDAY_EVENING,WEEKEND_MORNING}', '{SINGLES}', true, true, 3),
  (8, '현우', 'MALE', 'FORTIES', '2023-01-01', '2.5', '{영등포구,동작구}', '{WEEKDAY_EVENING}', '{SINGLES,DOUBLES}', true, true, 3),
  (9, '수빈', 'FEMALE', 'THIRTIES', '2022-11-01', '3.0', '{마포구,은평구}', '{WEEKEND_AFTERNOON}', '{DOUBLES}', true, true, 3),
  (10, '태윤', 'MALE', 'THIRTIES', '2021-07-01', '3.5', '{서초구,동작구}', '{WEEKDAY_EVENING,WEEKEND_MORNING}', '{SINGLES}', true, true, 5),
  (11, '서연', 'FEMALE', 'TWENTIES', '2024-03-01', '2.0', '{성동구,광진구}', '{WEEKEND_MORNING}', '{RALLY,DOUBLES}', true, true, 2),
  (12, '지호', 'MALE', 'FORTIES', '2019-05-01', '4.0+', '{강남구,서초구}', '{WEEKDAY_DAY,WEEKEND_MORNING}', '{SINGLES,DOUBLES}', true, true, 4),
  (13, '하준', 'MALE', 'THIRTIES', '2020-10-01', '3.5', '{송파구}', '{WEEKDAY_EVENING}', '{SINGLES,DOUBLES}', true, true, 4),
  (14, '지안', 'FEMALE', 'THIRTIES', '2022-04-01', '3.0', '{용산구,중구}', '{WEEKDAY_EVENING,WEEKEND_AFTERNOON}', '{SINGLES,MIXED_DOUBLES}', true, true, 3),
  (15, '시우', 'MALE', 'TWENTIES', '2023-10-01', '2.5', '{광진구,성동구}', '{WEEKEND_AFTERNOON}', '{SINGLES,RALLY}', true, true, 3),
  (16, '유나', 'FEMALE', 'TWENTIES', '2024-01-01', '2.0', '{마포구,서대문구}', '{WEEKEND_MORNING}', '{RALLY}', false, true, 2),
  (17, '은우', 'MALE', 'THIRTIES', '2021-12-01', '3.5', '{영등포구,양천구}', '{WEEKDAY_EVENING,WEEKEND_MORNING}', '{SINGLES,DOUBLES}', true, true, 4),
  (18, '채원', 'FEMALE', 'THIRTIES', '2022-06-01', '3.0', '{강남구}', '{WEEKDAY_DAY}', '{DOUBLES,MIXED_DOUBLES}', true, true, 2),
  (19, '준서', 'MALE', 'TWENTIES', '2023-03-01', '2.5', '{동작구,관악구}', '{WEEKDAY_EVENING}', '{SINGLES}', true, true, 3),
  (20, '다은', 'FEMALE', 'FORTIES', '2020-04-01', '3.5', '{송파구,강동구}', '{WEEKDAY_DAY,WEEKEND_MORNING}', '{DOUBLES}', true, true, 3),
  (21, '건우', 'MALE', 'THIRTIES', '2018-09-01', '4.0+', '{서초구}', '{WEEKEND_MORNING,WEEKEND_AFTERNOON}', '{SINGLES}', true, true, 3),
  (22, '소율', 'FEMALE', 'TWENTIES', '2024-05-01', '1.5', '{마포구}', '{WEEKEND_AFTERNOON}', '{RALLY}', false, true, 1),
  (23, '우진', 'MALE', 'THIRTIES', '2022-08-01', '3.0', '{중구,종로구}', '{WEEKDAY_EVENING}', '{SINGLES,DOUBLES}', true, true, 4),
  (24, '예린', 'FEMALE', 'THIRTIES', '2023-02-01', '2.5', '{양천구,강서구}', '{WEEKDAY_DAY}', '{DOUBLES,RALLY}', true, true, 2),
  (25, '선우', 'MALE', 'FORTIES', '2021-05-01', '3.0', '{광진구}', '{WEEKEND_MORNING}', '{SINGLES,DOUBLES}', true, true, 3),
  (26, '지유', 'FEMALE', 'TWENTIES', '2023-09-01', '2.5', '{서대문구,은평구}', '{WEEKDAY_EVENING}', '{SINGLES,RALLY}', true, true, 3),
  (27, '연우', 'MALE', 'TWENTIES', '2024-02-01', '2.0', '{관악구,동작구}', '{WEEKEND_AFTERNOON}', '{RALLY,SINGLES}', true, true, 2),
  (28, '하윤', 'FEMALE', 'THIRTIES', '2021-09-01', '3.0', '{성동구,용산구}', '{WEEKDAY_EVENING,WEEKEND_MORNING}', '{SINGLES,MIXED_DOUBLES}', true, true, 3),
  (29, '민서', 'FEMALE', 'FORTIES', '2020-06-01', '3.5', '{강남구,송파구}', '{WEEKDAY_DAY}', '{DOUBLES}', false, true, 2),
  (30, '주원', 'MALE', 'THIRTIES', '2022-10-01', '3.0', '{마포구,영등포구}', '{WEEKDAY_EVENING,WEEKEND_AFTERNOON}', '{SINGLES}', true, true, 4),
  (31, '윤서', 'FEMALE', 'TWENTIES', '2023-07-01', '2.5', '{용산구}', '{WEEKEND_MORNING}', '{SINGLES,DOUBLES}', true, true, 2),
  (32, '지훈', 'MALE', 'FORTIES', '2019-11-01', '3.5', '{서초구,강남구}', '{WEEKDAY_EVENING}', '{SINGLES,DOUBLES}', true, true, 3),
  (33, '나윤', 'FEMALE', 'THIRTIES', '2022-03-01', '3.0', '{종로구,중구}', '{WEEKEND_AFTERNOON}', '{DOUBLES,MIXED_DOUBLES}', false, true, 2),
  (34, '도현', 'MALE', 'TWENTIES', '2023-05-01', '2.5', '{}', '{}', '{}', false, false, 2),
  (35, '서진', 'MALE', 'THIRTIES', '2021-01-01', '3.5', '{마포구,서대문구}', '{WEEKEND_MORNING}', '{SINGLES}', true, true, 3),
  (36, '가은', 'FEMALE', 'TWENTIES', '2024-04-01', '2.0', '{}', '{}', '{}', false, false, 1),
  (37, '승민', 'MALE', 'THIRTIES', '2022-01-01', '3.0', '{}', '{}', '{}', false, false, 2),
  (38, '로아', 'FEMALE', 'THIRTIES', '2023-11-01', '2.5', '{강동구}', '{WEEKDAY_DAY}', '{RALLY}', false, true, 1),
  (39, '재윤', 'MALE', 'FORTIES', '2020-08-01', '4.0+', '{영등포구}', '{WEEKDAY_EVENING,WEEKEND_MORNING}', '{SINGLES}', true, true, 2),
  (40, '아린', 'FEMALE', 'TWENTIES', '2024-06-01', '2.0', '{}', '{}', '{}', false, false, 1);

-- ---------------------------------------------------------------------------
-- 1. 계정과 프로필
-- auth.users에 넣으면 가입 트리거가 profiles를, profiles 트리거가 player_profiles를 만듭니다.
-- ---------------------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, recovery_token, email_change_token_new,
  email_change, email_change_token_current, phone_change, phone_change_token,
  reauthentication_token, is_sso_user, is_anonymous
)
select
  '00000000-0000-0000-0000-000000000000',
  ('5eed0000-0000-4000-8000-' || lpad(sp.n::text, 12, '0'))::uuid,
  'authenticated',
  'authenticated',
  format('seed-player-%s@seed.rallit.invalid', lpad(sp.n::text, 2, '0')),
  '',
  '{"provider": "email", "providers": ["email"]}'::jsonb,
  jsonb_build_object('full_name', sp.nickname),
  now() - interval '60 days',
  now() - interval '60 days',
  '', '', '', '', '', '', '', '',
  false,
  false
from seed_players sp
on conflict (id) do nothing;

do $$
declare
  r record;
  v_id uuid;
  v_nick text;
begin
  for r in select * from seed_players order by n loop
    v_id := ('5eed0000-0000-4000-8000-' || lpad(r.n::text, 12, '0'))::uuid;
    v_nick := r.nickname;
    -- 같은 닉네임을 쓰는 다른 사용자가 있으면 번호를 붙입니다.
    if exists (select 1 from public.profiles p where p.nickname = v_nick and p.id <> v_id) then
      v_nick := r.nickname || r.n;
    end if;

    update public.profiles
    set nickname = v_nick,
        gender = r.gender,
        age_group = r.age_group,
        tennis_started_on = r.started_on,
        ntrp = r.ntrp,
        onboarding_completed = true,
        updated_at = now()
    where id = v_id;

    update public.player_profiles
    set activity_districts = r.districts,
        preferred_time_slots = r.time_slots,
        preferred_formats = r.formats,
        accepts_proposals = r.accepts,
        profile_completed_at = case
          when r.completed then coalesce(profile_completed_at, now() - interval '30 days')
        end,
        updated_at = now()
    where user_id = v_id;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. 지난 6주의 경기와 결과
-- 랭킹 단식이 가장 많고, 랭킹 복식, 일반 복식·단식, 랠리를 섞습니다.
-- 최근 2주는 하루 7~9경기, 그 전은 하루 4~6경기입니다. 한 사람은 하루에 한 경기만 합니다.
-- 랭킹 매치는 확정된 결과를 넣고 private.record_result_points로 포인트를 남깁니다.
-- 일반·랠리 매치의 참여 기록은 마지막의 지연 처리(settle_due_items)가 남깁니다.
-- ---------------------------------------------------------------------------
do $$
declare
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_pool uuid[];
  v_courts uuid[];
  d date;
  k integer;
  i integer;
  v_try integer;
  v_n integer;
  v_hours integer[];
  v_used uuid[];
  v_start timestamptz;
  v_roll float8;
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
  v_p1 float8;
  v_team1_won boolean;
  v_retired boolean;
  v_sets integer;
  v_win integer;
  v_lose integer;
  v_w integer[];
  v_l integer[];
  v_submit_team1 boolean;
  v_submitted timestamptz;
  v_confirmed timestamptz;
  v_auto boolean;
  v_result uuid;
begin
  select array_agg(('5eed0000-0000-4000-8000-' || lpad(sp.n::text, 12, '0'))::uuid order by sp.n)
  into v_pool
  from seed_players sp, generate_series(1, sp.weight);

  select array_agg(c.id order by c.id) into v_courts from public.courts c;

  for d in select g::date from generate_series(v_today - 41, v_today, interval '1 day') g loop
    -- 이미 만든 날은 건너뜁니다.
    if exists (
      select 1 from public.matches m
      where m.id in (
        select md5('rallit-seed:past:' || d || ':' || g)::uuid from generate_series(1, 12) g
      )
    ) then
      continue;
    end if;

    v_n := case
      when d >= v_today - 13 then 7 + floor(random() * 3)::integer
      else 4 + floor(random() * 3)::integer
    end;
    select array_agg(h order by h) into v_hours
    from (
      select (array[7, 9, 10, 13, 15, 19, 20, 21])[1 + floor(random() * 8)::integer] as h
      from generate_series(1, v_n)
    ) x;

    -- 그날 이미 경기가 있는 사람(체험용 데이터 등)은 빼고 고릅니다.
    select coalesce(array_agg(distinct mp.user_id), '{}') into v_used
    from public.match_participants mp
    join public.matches m on m.id = mp.match_id
    where (m.starts_at at time zone 'Asia/Seoul')::date = d
      and mp.status = 'CONFIRMED';

    for k in 1..v_n loop
      v_start := (d + make_time(v_hours[k], 0, 0)) at time zone 'Asia/Seoul';
      continue when v_start + interval '2 hours' > now() - interval '30 minutes';

      v_roll := random();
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
      for v_try in 1..20 loop
        v_host := v_pool[1 + floor(random() * cardinality(v_pool))::integer];
        exit when not (v_host = any (v_used));
        v_host := null;
      end loop;
      continue when v_host is null;

      select coalesce(pp.ntrp_value, 3.0) into v_host_ntrp
      from public.player_profiles pp where pp.user_id = v_host;

      -- 실력이 비슷한(NTRP 0.5 차이 이내) 상대를 먼저 찾고, 없으면 1.0 차이까지 넓힙니다.
      select array_agg(x.user_id) into v_others
      from (
        select pp.user_id
        from public.player_profiles pp
        where pp.user_id::text like '5eed0000-%'
          and pp.user_id <> v_host
          and not (pp.user_id = any (v_used))
          and abs(coalesce(pp.ntrp_value, 3.0) - v_host_ntrp) <= 0.5
        order by random()
        limit v_cap - 1
      ) x;
      if coalesce(cardinality(v_others), 0) < v_cap - 1 then
        select array_agg(x.user_id) into v_others
        from (
          select pp.user_id
          from public.player_profiles pp
          where pp.user_id::text like '5eed0000-%'
            and pp.user_id <> v_host
            and not (pp.user_id = any (v_used))
            and abs(coalesce(pp.ntrp_value, 3.0) - v_host_ntrp) <= 1.0
          order by random()
          limit v_cap - 1
        ) x;
      end if;
      continue when coalesce(cardinality(v_others), 0) < v_cap - 1;
      v_all := array[v_host] || v_others;

      -- 호스트의 활동 지역 코트를 고르고, 없으면 아무 코트나 고릅니다.
      select c.id into v_court
      from public.courts c
      join public.player_profiles pp on pp.user_id = v_host
      where c.district = any (pp.activity_districts)
      order by random()
      limit 1;
      if v_court is null then
        v_court := v_courts[1 + floor(random() * cardinality(v_courts))::integer];
      end if;

      v_match := md5('rallit-seed:past:' || d || ':' || k)::uuid;
      insert into public.matches (
        id, host_id, match_type, format, starts_at, ends_at, court_id, fee_per_person,
        capacity, ntrp_min, ntrp_max, created_at
      )
      select
        v_match, v_host, v_type, v_format, v_start, v_start + interval '2 hours', v_court,
        (8 + floor(random() * 7)::integer) * 1000, v_cap,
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
      v_used := v_used || v_all;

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
      v_team1_won := random() < v_p1;
      v_retired := random() < 0.03;
      v_sets := case when v_retired then 1 when random() < 0.8 then 1 else 2 end;

      v_w := '{}';
      v_l := '{}';
      for i in 1..v_sets loop
        if v_retired then
          v_win := 2 + floor(random() * 3)::integer;
          v_lose := floor(random() * v_win)::integer;
        else
          v_roll := random();
          if v_roll < 0.08 then
            v_win := 7; v_lose := 6;
          elsif v_roll < 0.22 then
            v_win := 7; v_lose := 5;
          else
            v_win := 6; v_lose := floor(random() * 5)::integer;
          end if;
        end if;
        v_w := v_w || v_win;
        v_l := v_l || v_lose;
      end loop;

      v_submit_team1 := random() < 0.5;
      v_submitted := least(
        v_start + interval '2 hours' + make_interval(mins => 20 + floor(random() * 160)::integer),
        now() - interval '2 minutes'
      );
      v_auto := random() < 0.1;
      v_confirmed := case
        when v_auto then v_submitted + interval '48 hours'
        else v_submitted + make_interval(hours => 1 + floor(random() * 10)::integer)
      end;
      if v_confirmed > now() then
        -- 아직 기한 전이면 상대가 방금 확인한 것으로 둡니다.
        v_confirmed := greatest(v_submitted, now() - interval '1 minute');
        v_auto := false;
      end if;

      -- A팀은 결과를 입력한 사람의 팀입니다.
      insert into public.match_results (
        match_id, submitted_by, team_a, team_b, team_a_games, team_b_games, winner_team,
        is_retired, status, submitted_at, confirm_by, confirmed_at, confirmed_by, auto_confirmed
      )
      values (
        v_match,
        case when v_submit_team1 then v_team1[1] else v_team2[1] end,
        case when v_submit_team1 then v_team1 else v_team2 end,
        case when v_submit_team1 then v_team2 else v_team1 end,
        case when v_submit_team1 = v_team1_won then v_w else v_l end,
        case when v_submit_team1 = v_team1_won then v_l else v_w end,
        case when v_submit_team1 = v_team1_won then 'A' else 'B' end,
        v_retired,
        'CONFIRMED',
        v_submitted,
        v_submitted + interval '48 hours',
        v_confirmed,
        case when v_auto then null when v_submit_team1 then v_team2[1] else v_team1[1] end,
        v_auto
      )
      returning id into v_result;

      perform private.record_result_points(v_result, v_confirmed);
    end loop;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. 앞으로 2주의 열린 매치
-- 랭킹 단식은 대부분 호스트만 있는 모집중(1/2), 복식은 1~4명이 모인 상태로 둡니다.
-- 일부 매치에는 수락 대기 신청 1건을 넣습니다.
-- ---------------------------------------------------------------------------
do $$
declare
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_pool uuid[];
  v_courts uuid[];
  d date;
  k integer;
  v_try integer;
  v_n integer;
  v_hours integer[];
  v_used uuid[];
  v_start timestamptz;
  v_roll float8;
  v_type text;
  v_format text;
  v_cap integer;
  v_extra integer;
  v_host uuid;
  v_host_ntrp numeric;
  v_others uuid[];
  v_pending uuid;
  v_match uuid;
  v_court uuid;
  v_ntrp_min numeric;
  v_ntrp_max numeric;
begin
  select array_agg(('5eed0000-0000-4000-8000-' || lpad(sp.n::text, 12, '0'))::uuid order by sp.n)
  into v_pool
  from seed_players sp, generate_series(1, sp.weight);

  select array_agg(c.id order by c.id) into v_courts from public.courts c;

  for d in select g::date from generate_series(v_today, v_today + 13, interval '1 day') g loop
    if exists (
      select 1 from public.matches m
      where m.id in (
        select md5('rallit-seed:upcoming:' || d || ':' || g)::uuid from generate_series(1, 12) g
      )
    ) then
      continue;
    end if;

    v_n := 3 + floor(random() * 3)::integer;
    select array_agg(h order by h) into v_hours
    from (
      select (array[7, 9, 10, 13, 15, 19, 20, 21])[1 + floor(random() * 8)::integer] as h
      from generate_series(1, v_n)
    ) x;

    select coalesce(array_agg(distinct mp.user_id), '{}') into v_used
    from public.match_participants mp
    join public.matches m on m.id = mp.match_id
    where (m.starts_at at time zone 'Asia/Seoul')::date = d
      and mp.status in ('PENDING', 'PAYMENT_PENDING', 'CONFIRMED');

    for k in 1..v_n loop
      v_start := (d + make_time(v_hours[k], 0, 0)) at time zone 'Asia/Seoul';
      continue when v_start < now() + interval '3 hours';

      v_roll := random();
      if v_roll < 0.45 then
        v_type := 'RANKING'; v_format := 'SINGLES';
      elsif v_roll < 0.60 then
        v_type := 'RANKING'; v_format := 'DOUBLES';
      elsif v_roll < 0.85 then
        v_type := 'GENERAL'; v_format := 'DOUBLES';
      elsif v_roll < 0.95 then
        v_type := 'GENERAL'; v_format := 'SINGLES';
      else
        v_type := 'RALLY'; v_format := 'RALLY';
      end if;
      v_cap := private.capacity_for(v_format);
      v_extra := case
        when v_cap = 2 then case when random() < 0.3 then 1 else 0 end
        else floor(random() * 4)::integer
      end;

      v_host := null;
      for v_try in 1..20 loop
        v_host := v_pool[1 + floor(random() * cardinality(v_pool))::integer];
        exit when not (v_host = any (v_used));
        v_host := null;
      end loop;
      continue when v_host is null;

      select coalesce(pp.ntrp_value, 3.0) into v_host_ntrp
      from public.player_profiles pp where pp.user_id = v_host;

      select coalesce(array_agg(x.user_id), '{}') into v_others
      from (
        select pp.user_id
        from public.player_profiles pp
        where pp.user_id::text like '5eed0000-%'
          and pp.user_id <> v_host
          and not (pp.user_id = any (v_used))
          and abs(coalesce(pp.ntrp_value, 3.0) - v_host_ntrp) <= 0.5
        order by random()
        limit v_extra
      ) x;

      v_pending := null;
      if 1 + cardinality(v_others) < v_cap and random() < 0.35 then
        select pp.user_id into v_pending
        from public.player_profiles pp
        where pp.user_id::text like '5eed0000-%'
          and pp.user_id <> v_host
          and not (pp.user_id = any (v_used || v_others))
          and abs(coalesce(pp.ntrp_value, 3.0) - v_host_ntrp) <= 0.5
        order by random()
        limit 1;
      end if;

      select c.id into v_court
      from public.courts c
      join public.player_profiles pp on pp.user_id = v_host
      where c.district = any (pp.activity_districts)
      order by random()
      limit 1;
      if v_court is null then
        v_court := v_courts[1 + floor(random() * cardinality(v_courts))::integer];
      end if;

      if v_cap = 2 then
        if random() < 0.6 then
          v_ntrp_min := v_host_ntrp;
          v_ntrp_max := v_host_ntrp;
        else
          v_ntrp_min := greatest(v_host_ntrp - 0.5, 1.0);
          v_ntrp_max := v_host_ntrp + 0.5;
        end if;
      else
        v_ntrp_min := greatest(v_host_ntrp - 0.5, 1.0);
        v_ntrp_max := case when random() < 0.5 then null else v_host_ntrp + 0.5 end;
      end if;

      v_match := md5('rallit-seed:upcoming:' || d || ':' || k)::uuid;
      insert into public.matches (
        id, host_id, match_type, format, starts_at, ends_at, court_id, fee_per_person,
        capacity, ntrp_min, ntrp_max, created_at
      )
      values (
        v_match, v_host, v_type, v_format, v_start, v_start + interval '2 hours', v_court,
        (8 + floor(random() * 7)::integer) * 1000, v_cap, v_ntrp_min, v_ntrp_max,
        now() - make_interval(hours => 6 + floor(random() * 96)::integer)
      )
      on conflict (id) do nothing;
      continue when not found;

      insert into public.match_participants (
        match_id, user_id, status, source, paid_at, status_changed_at
      )
      values (v_match, v_host, 'CONFIRMED', 'HOST', null, now() - interval '3 days');

      insert into public.match_participants (
        match_id, user_id, status, source, paid_at, status_changed_at
      )
      select v_match, u, 'CONFIRMED', 'APPLICATION', now() - interval '1 day', now() - interval '1 day'
      from unnest(v_others) as t(u);

      if v_pending is not null then
        insert into public.match_participants (match_id, user_id, status, source, status_changed_at)
        values (v_match, v_pending, 'PENDING', 'APPLICATION', now() - interval '5 hours');
      end if;

      v_used := v_used || v_host || v_others;
      if v_pending is not null then
        v_used := v_used || v_pending;
      end if;
    end loop;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. 플레이어끼리 주고받은 경기 제안 (응답 대기 4, 거절 2, 기한 만료 2)
-- 응답 대기 제안은 24시간 안에 응답이 없으면 기한 만료로 바뀝니다.
-- ---------------------------------------------------------------------------
insert into public.match_proposals (
  id, sender_id, receiver_id, mode, match_type, format, starts_at, ends_at, court_id,
  fee_per_person, ntrp_min, ntrp_max, message, status, respond_by, responded_at, created_at
)
select
  md5('rallit-seed:proposal:' || p.i)::uuid,
  s.user_id,
  r.user_id,
  'NEW_MATCH',
  p.match_type,
  p.format,
  t.starts_at,
  t.starts_at + interval '2 hours',
  p.court_id::uuid,
  p.fee,
  least(s.ntrp_value, r.ntrp_value),
  greatest(s.ntrp_value, r.ntrp_value),
  p.message,
  p.status,
  case p.status
    when 'PENDING' then least(now() + interval '20 hours', t.starts_at - interval '1 hour')
    when 'REJECTED' then now() - interval '2 days'
    else now() - interval '3 days'
  end,
  case p.status
    when 'PENDING' then null
    when 'REJECTED' then now() - interval '2 days 18 hours'
    else now() - interval '3 days'
  end,
  case p.status
    when 'PENDING' then now() - interval '4 hours'
    when 'REJECTED' then now() - interval '3 days'
    else now() - interval '4 days'
  end
from (
  values
    (1, 2, 7, 'RANKING', 'SINGLES', 2, 19, 'c0000000-0000-4000-8000-000000000003', 10000, '랭킹전 한 판 어때요?', 'PENDING'),
    (2, 10, 3, 'RANKING', 'SINGLES', 3, 10, 'c0000000-0000-4000-8000-000000000001', 10000, '실력이 비슷해서 제안해요', 'PENDING'),
    (3, 13, 5, 'GENERAL', 'SINGLES', 4, 20, 'c0000000-0000-4000-8000-000000000006', 12000, '시간 맞으면 같이 쳐요', 'PENDING'),
    (4, 6, 9, 'GENERAL', 'DOUBLES', 5, 10, 'c0000000-0000-4000-8000-000000000003', 8000, '캔볼 포함입니다', 'PENDING'),
    (5, 4, 15, 'RALLY', 'RALLY', 2, 15, 'c0000000-0000-4000-8000-000000000010', 8000, '가볍게 한 게임 해요', 'REJECTED'),
    (6, 17, 30, 'RANKING', 'SINGLES', 1, 20, 'c0000000-0000-4000-8000-000000000011', 10000, '랭킹전 한 판 어때요?', 'REJECTED'),
    (7, 23, 14, 'GENERAL', 'SINGLES', -1, 19, 'c0000000-0000-4000-8000-000000000002', 10000, '시간 맞으면 같이 쳐요', 'EXPIRED'),
    (8, 1, 35, 'RANKING', 'SINGLES', -2, 9, 'c0000000-0000-4000-8000-000000000003', 12000, '실력이 비슷해서 제안해요', 'EXPIRED')
) as p(i, sender_n, receiver_n, match_type, format, day_offset, hour, court_id, fee, message, status)
join public.player_profiles s
  on s.user_id = ('5eed0000-0000-4000-8000-' || lpad(p.sender_n::text, 12, '0'))::uuid
join public.player_profiles r
  on r.user_id = ('5eed0000-0000-4000-8000-' || lpad(p.receiver_n::text, 12, '0'))::uuid
cross join lateral (
  select
    (((now() at time zone 'Asia/Seoul')::date + p.day_offset) + make_time(p.hour, 0, 0))
      at time zone 'Asia/Seoul' as starts_at
) t
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 5. 함께 친 사람 후기 태그. 사람마다 자주 받는 태그 하나에 다른 태그를 섞습니다.
-- ---------------------------------------------------------------------------
insert into public.player_reviews (id, reviewee_id, reviewer_id, tags, created_at)
select
  md5('rallit-seed:review:' || sp.n || ':' || j)::uuid,
  ('5eed0000-0000-4000-8000-' || lpad(sp.n::text, 12, '0'))::uuid,
  ('5eed0000-0000-4000-8000-' || lpad((((sp.n + j * 7 - 1) % 40) + 1)::text, 12, '0'))::uuid,
  array(
    select distinct x
    from unnest(array[
      tag.list[(sp.n % 6) + 1],
      tag.list[((sp.n + j) % 6) + 1],
      case when j % 3 = 0 then tag.list[((sp.n * 5 + j) % 6) + 1] end
    ]) as u(x)
    where x is not null
  ),
  now() - make_interval(days => j * 2 + (sp.n % 3))
from seed_players sp
cross join lateral generate_series(1, (sp.n * 7) % 13 + sp.weight) j
cross join (
  select array[
    'PUNCTUAL', 'LONG_RALLY', 'GOOD_MANNERS', 'SIMILAR_LEVEL', 'KIND_TEACHER', 'FUN_TO_PLAY'
  ] as list
) tag
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 6. 지연 처리: 끝난 일반·랠리 매치의 참여 기록, 기한이 지난 제안·신청 정리
-- ---------------------------------------------------------------------------
select private.settle_due_items();

commit;

-- 결과 확인
select
  (select count(*) from public.player_profiles where user_id::text like '5eed0000-%') as seed_players,
  (select count(*) from public.matches m where m.host_id::text like '5eed0000-%') as matches,
  (select count(*) from public.match_results) as results,
  (select count(*) from public.ranking_points) as ranking_points,
  (select count(*) from public.match_proposals) as proposals,
  (select count(*) from public.player_reviews) as reviews;
