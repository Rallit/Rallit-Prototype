-- 플레이어 소셜·경기 제안 화면(PLY-01~03) 확인용 시드입니다. 실험용 DB(rallit-prototype-dev)에서만 실행합니다.
--
-- 대상: 시험 계정 fa-social@test.rallit.invalid(a11ce000-0000-4000-8000-000000000104)과 시드 플레이어(5eed0000-...).
-- 몇 번을 실행해도 같은 상태가 됩니다. 실행하면 시험 계정이 주고받은 제안과,
-- 시험 계정이 연 매치·제안으로 생긴 매치를 지우고 아래 데이터를 다시 넣습니다.
--
-- 넣는 것
-- - 시험 계정의 선호 조건(서초구·강남구, 주말 오전·평일 오후, 단식·복식)과 '경기 제안 받기' 켜기
-- - 지난 매치 4개(최근 함께한 사람은 최근 3개 매치만 나옵니다)
-- - 앞으로의 모집중 매치: 시드가 연 복식 1개(기존 매치로 받은 제안용), 시험 계정이 연 단식·복식 2개
-- - 받은 제안 4개(응답 대기): 남은 시간 40분·5시간·12시간·20시간
-- - 보낸 제안 8개: 응답 대기 2, 수락 2, 거절 2, 기한 만료 2
-- 시드로 넣은 행은 is_demo = true라 봇이 반응하지 않습니다. 봇 반응은 화면에서 새로 보낸 제안으로 확인합니다.

do $$
declare
  v_me constant uuid := 'a11ce000-0000-4000-8000-000000000104';
  v_hour timestamptz := date_trunc('hour', now());
  c_banpo constant uuid := 'c0000000-0000-4000-8000-000000000001';
  c_yangjae constant uuid := 'c0000000-0000-4000-8000-000000000005';
  c_jamwon constant uuid := 'c0000000-0000-4000-8000-000000000009';
  c_olympic constant uuid := 'c0000000-0000-4000-8000-000000000006';
  m1 constant uuid := 'a11ce104-0000-4000-8000-000000000001';
  m2 constant uuid := 'a11ce104-0000-4000-8000-000000000002';
  m3 constant uuid := 'a11ce104-0000-4000-8000-000000000003';
  m4 constant uuid := 'a11ce104-0000-4000-8000-000000000004';
  m5 constant uuid := 'a11ce104-0000-4000-8000-000000000005';
  m6 constant uuid := 'a11ce104-0000-4000-8000-000000000006';
  m7 constant uuid := 'a11ce104-0000-4000-8000-000000000007';
begin
  if not exists (select 1 from public.player_profiles where user_id = v_me) then
    raise exception '시험 계정 fa-social이 없어요. 먼저 로그인과 온보딩을 마쳐 주세요.';
  end if;

  -- 1. 지난 상태 지우기 (시험 계정이 낀 행만)
  delete from public.match_proposals where sender_id = v_me or receiver_id = v_me;
  delete from public.matches m
  where m.id::text like 'a11ce104-%'
    or m.host_id = v_me
    or (m.origin = 'PROPOSAL' and exists (
      select 1 from public.match_participants mp where mp.match_id = m.id and mp.user_id = v_me
    ));
  delete from public.match_participants where user_id = v_me;

  -- 2. 시험 계정의 선호 조건
  update public.player_profiles
  set activity_districts = array['서초구', '강남구'],
      preferred_time_slots = array['WEEKEND_MORNING', 'WEEKDAY_AFTERNOON'],
      preferred_formats = array['SINGLES', 'DOUBLES'],
      accepts_proposals = true,
      profile_completed_at = coalesce(profile_completed_at, now())
  where user_id = v_me;

  -- 3. 매치
  insert into public.matches (
    id, host_id, match_type, format, starts_at, ends_at, court_id, fee_per_person,
    capacity, ntrp_min, ntrp_max, is_demo, created_at
  )
  values
    -- 지난 매치: 최근 3개(m1~m3)만 최근 함께한 사람에 나옵니다.
    (m1, '5eed0000-0000-4000-8000-000000000003', 'GENERAL', 'SINGLES',
      v_hour - interval '2 days', v_hour - interval '2 days' + interval '2 hours',
      c_banpo, 10000, 2, 3.0, 3.0, true, v_hour - interval '4 days'),
    (m2, '5eed0000-0000-4000-8000-000000000010', 'GENERAL', 'DOUBLES',
      v_hour - interval '5 days', v_hour - interval '5 days' + interval '2 hours',
      c_yangjae, 15000, 4, 3.0, 4.0, true, v_hour - interval '7 days'),
    (m3, v_me, 'GENERAL', 'SINGLES',
      v_hour - interval '8 days', v_hour - interval '8 days' + interval '2 hours',
      c_jamwon, 10000, 2, 3.0, 3.0, true, v_hour - interval '10 days'),
    (m4, '5eed0000-0000-4000-8000-000000000001', 'GENERAL', 'SINGLES',
      v_hour - interval '12 days', v_hour - interval '12 days' + interval '2 hours',
      c_banpo, 10000, 2, 3.0, 3.5, true, v_hour - interval '14 days'),
    -- 앞으로의 모집중 매치
    (m5, '5eed0000-0000-4000-8000-000000000014', 'GENERAL', 'DOUBLES',
      v_hour + interval '3 days', v_hour + interval '3 days' + interval '2 hours',
      c_jamwon, 20000, 4, 2.5, null, true, v_hour - interval '1 day'),
    (m6, v_me, 'GENERAL', 'SINGLES',
      v_hour + interval '4 days', v_hour + interval '4 days' + interval '2 hours',
      c_banpo, 10000, 2, 2.5, 3.5, true, v_hour - interval '1 day'),
    (m7, v_me, 'GENERAL', 'DOUBLES',
      v_hour + interval '6 days', v_hour + interval '6 days' + interval '2 hours',
      c_yangjae, 20000, 4, 2.0, null, true, v_hour - interval '1 day');

  insert into public.match_participants (
    match_id, user_id, status, source, paid_at, status_changed_at, is_demo, created_at
  )
  values
    (m1, '5eed0000-0000-4000-8000-000000000003', 'CONFIRMED', 'HOST', null, v_hour - interval '4 days', true, v_hour - interval '4 days'),
    (m1, v_me, 'CONFIRMED', 'APPLICATION', v_hour - interval '3 days', v_hour - interval '3 days', true, v_hour - interval '3 days'),
    (m2, '5eed0000-0000-4000-8000-000000000010', 'CONFIRMED', 'HOST', null, v_hour - interval '7 days', true, v_hour - interval '7 days'),
    (m2, '5eed0000-0000-4000-8000-000000000012', 'CONFIRMED', 'APPLICATION', v_hour - interval '6 days', v_hour - interval '6 days', true, v_hour - interval '6 days'),
    (m2, '5eed0000-0000-4000-8000-000000000005', 'CONFIRMED', 'APPLICATION', v_hour - interval '6 days', v_hour - interval '6 days', true, v_hour - interval '6 days'),
    (m2, v_me, 'CONFIRMED', 'APPLICATION', v_hour - interval '6 days', v_hour - interval '6 days', true, v_hour - interval '6 days'),
    (m3, v_me, 'CONFIRMED', 'HOST', null, v_hour - interval '10 days', true, v_hour - interval '10 days'),
    (m3, '5eed0000-0000-4000-8000-000000000007', 'CONFIRMED', 'APPLICATION', v_hour - interval '9 days', v_hour - interval '9 days', true, v_hour - interval '9 days'),
    (m4, '5eed0000-0000-4000-8000-000000000001', 'CONFIRMED', 'HOST', null, v_hour - interval '14 days', true, v_hour - interval '14 days'),
    (m4, v_me, 'CONFIRMED', 'APPLICATION', v_hour - interval '13 days', v_hour - interval '13 days', true, v_hour - interval '13 days'),
    (m5, '5eed0000-0000-4000-8000-000000000014', 'CONFIRMED', 'HOST', null, v_hour - interval '1 day', true, v_hour - interval '1 day'),
    (m5, '5eed0000-0000-4000-8000-000000000009', 'CONFIRMED', 'APPLICATION', v_hour - interval '20 hours', v_hour - interval '20 hours', true, v_hour - interval '20 hours'),
    (m6, v_me, 'CONFIRMED', 'HOST', null, v_hour - interval '1 day', true, v_hour - interval '1 day'),
    (m7, v_me, 'CONFIRMED', 'HOST', null, v_hour - interval '1 day', true, v_hour - interval '1 day'),
    (m7, '5eed0000-0000-4000-8000-000000000002', 'CONFIRMED', 'APPLICATION', v_hour - interval '20 hours', v_hour - interval '20 hours', true, v_hour - interval '20 hours');

  -- 4. 받은 제안 (응답 대기)
  insert into public.match_proposals (
    id, sender_id, receiver_id, mode, match_id, match_type, format, starts_at, ends_at,
    court_id, fee_per_person, ntrp_min, ntrp_max, message, status, respond_by, created_at, is_demo
  )
  values
    ('a11ce104-0000-4000-8000-000000000101', '5eed0000-0000-4000-8000-000000000003', v_me,
      'NEW_MATCH', null, 'RANKING', 'SINGLES',
      v_hour + interval '2 days', v_hour + interval '2 days' + interval '2 hours',
      c_banpo, 10000, 3.0, 3.0, '캔볼 제가 챙겨요~', 'PENDING',
      now() + interval '40 minutes', now() - interval '23 hours', true),
    ('a11ce104-0000-4000-8000-000000000102', '5eed0000-0000-4000-8000-000000000005', v_me,
      'NEW_MATCH', null, 'RANKING', 'SINGLES',
      v_hour + interval '5 days', v_hour + interval '5 days' + interval '2 hours',
      c_olympic, 12000, 3.0, 3.0, '랭킹전 한 판 어때요?', 'PENDING',
      now() + interval '5 hours', now() - interval '19 hours', true),
    ('a11ce104-0000-4000-8000-000000000103', '5eed0000-0000-4000-8000-000000000010', v_me,
      'NEW_MATCH', null, 'GENERAL', 'SINGLES',
      v_hour + interval '3 days', v_hour + interval '3 days' + interval '2 hours',
      c_yangjae, 8000, 3.0, 3.5, null, 'PENDING',
      now() + interval '12 hours', now() - interval '12 hours', true),
    ('a11ce104-0000-4000-8000-000000000104', '5eed0000-0000-4000-8000-000000000014', v_me,
      'EXISTING_MATCH', m5, 'GENERAL', 'DOUBLES',
      v_hour + interval '3 days', v_hour + interval '3 days' + interval '2 hours',
      c_jamwon, 20000, 2.5, null,
      '안녕하세요! 같은 동네 살아서 제안 보내봅니다~ 재밌게 쳐봐요!', 'PENDING',
      now() + interval '20 hours', now() - interval '4 hours', true);

  -- 5. 보낸 제안
  insert into public.match_proposals (
    id, sender_id, receiver_id, mode, match_type, format, starts_at, ends_at,
    court_id, fee_per_person, ntrp_min, ntrp_max, message, status, respond_by, responded_at,
    created_at, is_demo
  )
  values
    ('a11ce104-0000-4000-8000-000000000201', v_me, '5eed0000-0000-4000-8000-000000000006',
      'NEW_MATCH', 'GENERAL', 'SINGLES', v_hour + interval '2 days',
      v_hour + interval '2 days' + interval '2 hours', c_banpo, 10000, 3.0, 3.0,
      '가볍게 한 게임 해요', 'PENDING', now() + interval '23 hours', null,
      now() - interval '1 hour', true),
    ('a11ce104-0000-4000-8000-000000000202', v_me, '5eed0000-0000-4000-8000-000000000011',
      'NEW_MATCH', 'RANKING', 'SINGLES', v_hour + interval '4 days',
      v_hour + interval '4 days' + interval '2 hours', c_jamwon, 10000, 2.0, 3.0,
      null, 'PENDING', now() + interval '21 hours', null,
      now() - interval '3 hours', true),
    ('a11ce104-0000-4000-8000-000000000203', v_me, '5eed0000-0000-4000-8000-000000000007',
      'NEW_MATCH', 'GENERAL', 'SINGLES', v_hour + interval '1 day',
      v_hour + interval '1 day' + interval '2 hours', c_yangjae, 10000, 3.0, 3.0,
      null, 'ACCEPTED', now() - interval '1 day' + interval '23 hours', now() - interval '1 day',
      now() - interval '1 day' - interval '1 hour', true),
    ('a11ce104-0000-4000-8000-000000000204', v_me, '5eed0000-0000-4000-8000-000000000008',
      'NEW_MATCH', 'GENERAL', 'SINGLES', v_hour + interval '2 days',
      v_hour + interval '2 days' + interval '2 hours', c_banpo, 10000, 2.5, 3.0,
      null, 'REJECTED', now() - interval '2 days' + interval '20 hours', now() - interval '2 days',
      now() - interval '2 days' - interval '4 hours', true),
    ('a11ce104-0000-4000-8000-000000000205', v_me, '5eed0000-0000-4000-8000-000000000009',
      'NEW_MATCH', 'GENERAL', 'SINGLES', v_hour - interval '2 days',
      v_hour - interval '2 days' + interval '2 hours', c_jamwon, 10000, 3.0, 3.0,
      null, 'EXPIRED', now() - interval '3 days', null,
      now() - interval '4 days', true),
    ('a11ce104-0000-4000-8000-000000000206', v_me, '5eed0000-0000-4000-8000-000000000012',
      'NEW_MATCH', 'RANKING', 'SINGLES', v_hour - interval '1 day',
      v_hour - interval '1 day' + interval '2 hours', c_banpo, 15000, 3.0, 4.0,
      '랭킹전 한 판 어때요?', 'REJECTED', now() - interval '4 days' + interval '20 hours',
      now() - interval '4 days', now() - interval '4 days' - interval '4 hours', true),
    ('a11ce104-0000-4000-8000-000000000207', v_me, '5eed0000-0000-4000-8000-000000000013',
      'NEW_MATCH', 'GENERAL', 'SINGLES', v_hour - interval '4 days',
      v_hour - interval '4 days' + interval '2 hours', c_olympic, 10000, 3.0, 3.5,
      null, 'EXPIRED', now() - interval '5 days', null,
      now() - interval '6 days', true),
    ('a11ce104-0000-4000-8000-000000000208', v_me, '5eed0000-0000-4000-8000-000000000015',
      'NEW_MATCH', 'GENERAL', 'SINGLES', v_hour - interval '5 days',
      v_hour - interval '5 days' + interval '2 hours', c_yangjae, 10000, 2.5, 3.0,
      null, 'ACCEPTED', now() - interval '6 days' + interval '20 hours', now() - interval '6 days',
      now() - interval '6 days' - interval '4 hours', true);
end;
$$;

-- 결과 확인
select
  (select count(*) from public.match_proposals
    where receiver_id = 'a11ce000-0000-4000-8000-000000000104' and status = 'PENDING') as received_pending,
  (select count(*) from public.match_proposals
    where sender_id = 'a11ce000-0000-4000-8000-000000000104') as sent,
  (select count(*) from public.matches where id::text like 'a11ce104-%') as matches;
