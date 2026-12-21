-- 플레이어 탭 시드 데이터: 가짜 플레이어 40명과 경기 기록
--
-- migration이 아닙니다. Supabase 대시보드 > SQL Editor에 붙여 넣고 실행합니다.
-- supabase/migrations의 플레이어 탭 migration(20261129230000, 20261129230100, 20261130004500)이
-- 먼저 적용돼 있어야 합니다.
--
-- 여러 번 실행해도 됩니다. 고정 id와 on conflict로 이미 있는 행은 건너뜁니다.
-- 처음 한 번 실행하면 그다음부터는 매시간 자동 갱신(pg_cron 작업 rallit-refresh-mock-data)이
-- 지나간 경기와 앞으로 2주의 열린 매치를 채웁니다. 자세한 내용은 같은 폴더의 README.md에 있습니다.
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
  -- 경기에 얼마나 자주 나오는지(1~5). 후기 개수에 씁니다.
  -- 경기 일정은 private.seed_player_pool()의 같은 값으로 만듭니다.
  weight integer not null
) on commit drop;

insert into seed_players values
  (1, '하린', 'FEMALE', 'THIRTIES', '2021-03-01', '3.5', '{마포구,서대문구}', '{WEEKDAY_AFTERNOON,WEEKEND_MORNING}', '{SINGLES,DOUBLES}', true, true, 5),
  (2, '민준', 'MALE', 'THIRTIES', '2022-05-01', '3.0', '{마포구}', '{WEEKDAY_AFTERNOON}', '{SINGLES}', true, true, 5),
  (3, '지우', 'FEMALE', 'TWENTIES', '2022-09-01', '3.0', '{서초구,강남구}', '{WEEKEND_MORNING,WEEKEND_AFTERNOON}', '{SINGLES,RALLY}', true, true, 4),
  (4, '서아', 'FEMALE', 'TWENTIES', '2023-04-01', '2.5', '{마포구,용산구}', '{WEEKDAY_AFTERNOON,WEEKEND_AFTERNOON}', '{SINGLES,RALLY}', true, true, 4),
  (5, '예준', 'MALE', 'THIRTIES', '2022-02-01', '3.0', '{송파구,강동구}', '{WEEKEND_MORNING}', '{SINGLES,DOUBLES}', true, true, 4),
  (6, '수아', 'FEMALE', 'THIRTIES', '2023-06-01', '3.0', '{서대문구,마포구}', '{WEEKDAY_MORNING,WEEKEND_MORNING}', '{DOUBLES,MIXED_DOUBLES}', true, true, 3),
  (7, '도윤', 'MALE', 'TWENTIES', '2023-08-01', '3.0', '{마포구}', '{WEEKDAY_AFTERNOON,WEEKEND_MORNING}', '{SINGLES}', true, true, 3),
  (8, '현우', 'MALE', 'FORTIES', '2023-01-01', '2.5', '{영등포구,동작구}', '{WEEKDAY_AFTERNOON}', '{SINGLES,DOUBLES}', true, true, 3),
  (9, '수빈', 'FEMALE', 'THIRTIES', '2022-11-01', '3.0', '{마포구,은평구}', '{WEEKEND_AFTERNOON}', '{DOUBLES}', true, true, 3),
  (10, '태윤', 'MALE', 'THIRTIES', '2021-07-01', '3.5', '{서초구,동작구}', '{WEEKDAY_AFTERNOON,WEEKEND_MORNING}', '{SINGLES}', true, true, 5),
  (11, '서연', 'FEMALE', 'TWENTIES', '2024-03-01', '2.0', '{성동구,광진구}', '{WEEKEND_MORNING}', '{RALLY,DOUBLES}', true, true, 2),
  (12, '지호', 'MALE', 'FORTIES', '2019-05-01', '4.0+', '{강남구,서초구}', '{WEEKDAY_MORNING,WEEKEND_MORNING}', '{SINGLES,DOUBLES}', true, true, 4),
  (13, '하준', 'MALE', 'THIRTIES', '2020-10-01', '3.5', '{송파구}', '{WEEKDAY_AFTERNOON}', '{SINGLES,DOUBLES}', true, true, 4),
  (14, '지안', 'FEMALE', 'THIRTIES', '2022-04-01', '3.0', '{용산구,중구}', '{WEEKDAY_AFTERNOON,WEEKEND_AFTERNOON}', '{SINGLES,MIXED_DOUBLES}', true, true, 3),
  (15, '시우', 'MALE', 'TWENTIES', '2023-10-01', '2.5', '{광진구,성동구}', '{WEEKEND_AFTERNOON}', '{SINGLES,RALLY}', true, true, 3),
  (16, '유나', 'FEMALE', 'TWENTIES', '2024-01-01', '2.0', '{마포구,서대문구}', '{WEEKEND_MORNING}', '{RALLY}', false, true, 2),
  (17, '은우', 'MALE', 'THIRTIES', '2021-12-01', '3.5', '{영등포구,양천구}', '{WEEKDAY_AFTERNOON,WEEKEND_MORNING}', '{SINGLES,DOUBLES}', true, true, 4),
  (18, '채원', 'FEMALE', 'THIRTIES', '2022-06-01', '3.0', '{강남구}', '{WEEKDAY_MORNING}', '{DOUBLES,MIXED_DOUBLES}', true, true, 2),
  (19, '준서', 'MALE', 'TWENTIES', '2023-03-01', '2.5', '{동작구,관악구}', '{WEEKDAY_AFTERNOON}', '{SINGLES}', true, true, 3),
  (20, '다은', 'FEMALE', 'FORTIES', '2020-04-01', '3.5', '{송파구,강동구}', '{WEEKDAY_MORNING,WEEKEND_MORNING}', '{DOUBLES}', true, true, 3),
  (21, '건우', 'MALE', 'THIRTIES', '2018-09-01', '4.0+', '{서초구}', '{WEEKEND_MORNING,WEEKEND_AFTERNOON}', '{SINGLES}', true, true, 3),
  (22, '소율', 'FEMALE', 'TWENTIES', '2024-05-01', '1.5', '{마포구}', '{WEEKEND_AFTERNOON}', '{RALLY}', false, true, 1),
  (23, '우진', 'MALE', 'THIRTIES', '2022-08-01', '3.0', '{중구,종로구}', '{WEEKDAY_AFTERNOON}', '{SINGLES,DOUBLES}', true, true, 4),
  (24, '예린', 'FEMALE', 'THIRTIES', '2023-02-01', '2.5', '{양천구,강서구}', '{WEEKDAY_MORNING}', '{DOUBLES,RALLY}', true, true, 2),
  (25, '선우', 'MALE', 'FORTIES', '2021-05-01', '3.0', '{광진구}', '{WEEKEND_MORNING}', '{SINGLES,DOUBLES}', true, true, 3),
  (26, '지유', 'FEMALE', 'TWENTIES', '2023-09-01', '2.5', '{서대문구,은평구}', '{WEEKDAY_AFTERNOON}', '{SINGLES,RALLY}', true, true, 3),
  (27, '연우', 'MALE', 'TWENTIES', '2024-02-01', '2.0', '{관악구,동작구}', '{WEEKEND_AFTERNOON}', '{RALLY,SINGLES}', true, true, 2),
  (28, '하윤', 'FEMALE', 'THIRTIES', '2021-09-01', '3.0', '{성동구,용산구}', '{WEEKDAY_AFTERNOON,WEEKEND_MORNING}', '{SINGLES,MIXED_DOUBLES}', true, true, 3),
  (29, '민서', 'FEMALE', 'FORTIES', '2020-06-01', '3.5', '{강남구,송파구}', '{WEEKDAY_MORNING}', '{DOUBLES}', false, true, 2),
  (30, '주원', 'MALE', 'THIRTIES', '2022-10-01', '3.0', '{마포구,영등포구}', '{WEEKDAY_AFTERNOON,WEEKEND_AFTERNOON}', '{SINGLES}', true, true, 4),
  (31, '윤서', 'FEMALE', 'TWENTIES', '2023-07-01', '2.5', '{용산구}', '{WEEKEND_MORNING}', '{SINGLES,DOUBLES}', true, true, 2),
  (32, '지훈', 'MALE', 'FORTIES', '2019-11-01', '3.5', '{서초구,강남구}', '{WEEKDAY_AFTERNOON}', '{SINGLES,DOUBLES}', true, true, 3),
  (33, '나윤', 'FEMALE', 'THIRTIES', '2022-03-01', '3.0', '{종로구,중구}', '{WEEKEND_AFTERNOON}', '{DOUBLES,MIXED_DOUBLES}', false, true, 2),
  (34, '도현', 'MALE', 'TWENTIES', '2023-05-01', '2.5', '{}', '{}', '{}', false, false, 2),
  (35, '서진', 'MALE', 'THIRTIES', '2021-01-01', '3.5', '{마포구,서대문구}', '{WEEKEND_MORNING}', '{SINGLES}', true, true, 3),
  (36, '가은', 'FEMALE', 'TWENTIES', '2024-04-01', '2.0', '{}', '{}', '{}', false, false, 1),
  (37, '승민', 'MALE', 'THIRTIES', '2022-01-01', '3.0', '{}', '{}', '{}', false, false, 2),
  (38, '로아', 'FEMALE', 'THIRTIES', '2023-11-01', '2.5', '{강동구}', '{WEEKDAY_MORNING}', '{RALLY}', false, true, 1),
  (39, '재윤', 'MALE', 'FORTIES', '2020-08-01', '4.0+', '{영등포구}', '{WEEKDAY_AFTERNOON,WEEKEND_MORNING}', '{SINGLES}', true, true, 2),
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
-- 2. 지난 6주의 경기와 결과, 앞으로 2주의 열린 매치
-- migration(20261130004500_add_mock_data_refresh)의 함수로 만듭니다. 매시간 도는 자동 갱신과 같은 함수라
-- 날짜와 경기 번호마다 같은 경기가 나오고, 이미 있는 경기는 건너뜁니다.
-- 랭킹 매치는 확정된 결과와 랭킹 포인트까지 남기고, 끝난 지 30분이 지난 경기만 만듭니다.
-- ---------------------------------------------------------------------------
select sum(private.seed_fill_past(d::date)) as past_matches
from generate_series(
  (now() at time zone 'Asia/Seoul')::date - 41,
  (now() at time zone 'Asia/Seoul')::date,
  interval '1 day'
) as d;

select private.seed_fill_upcoming() as upcoming_matches;

-- ---------------------------------------------------------------------------
-- 3. 플레이어끼리 주고받은 경기 제안 (응답 대기 4, 거절 2, 기한 만료 2)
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
-- 4. 함께 친 사람 후기 태그. 사람마다 자주 받는 태그 하나에 다른 태그를 섞습니다.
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
-- 5. 지연 처리: 끝난 일반·랠리 매치의 참여 기록, 기한이 지난 제안·신청 정리
-- ---------------------------------------------------------------------------
select private.settle_due_items();

commit;

-- 결과 확인
select
  (select count(*) from public.player_profiles where private.is_seed(user_id)) as seed_players,
  (select count(*) from public.matches m where private.is_seed(m.host_id)) as matches,
  (select count(*) from public.match_results) as results,
  (select count(*) from public.ranking_points) as ranking_points,
  (select count(*) from public.match_proposals) as proposals,
  (select count(*) from public.player_reviews) as reviews;
