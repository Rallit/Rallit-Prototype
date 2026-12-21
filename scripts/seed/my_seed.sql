-- 마이 탭(MY-01, MY-02) 시험 데이터입니다. 실험용 DB(rallit-prototype-dev)에만 넣습니다.
-- 대상: 마이 트랙 시험 계정(a11ce000-0000-4000-8000-000000000108, 닉네임 테스트마이)과 시드 플레이어(5eed0000-...).
-- 실제 사용자 데이터는 만들거나 바꾸지 않습니다.
-- 여러 번 실행해도 같은 결과가 되도록 고정 id와 on conflict do nothing을 씁니다.
-- 시각은 처음 실행한 때를 기준으로 정해지고, 다시 실행해도 움직이지 않습니다.
--
-- 만드는 것
-- - 끝난 랭킹 단식(내가 이김, 결과 확정), 끝난 랭킹 복식(내가 호스트, 내 팀이 짐, 결과 확정)
-- - 끝난 일반 혼합복식, 끝난 랠리, 결과를 아직 넣지 않은 랭킹 단식(이틀 전, 어제)
--   (시드 플레이어 봇이 결과를 넣을 수 있어서, 시간이 지나면 결과가 생길 수 있습니다)
-- - 나 혼자 확정된 채 끝나 열리지 않은 랭킹 단식(어제)
-- - 취소된 매치 2개(참가한 매치, 내가 연 매치), 앞으로 열릴 내가 연 매치(모집중 2/4)
-- - 지난달 랭킹 단식 1경기(지난달 순위 배지용), 받은 후기 4개
-- - 시험 계정의 선호 조건(활동 지역, 시간대, 경기 방식, 경기 제안 받기)

begin;

-- 시험 계정이 있을 때만 넣습니다.
do $$
begin
  if not exists (
    select 1 from public.player_profiles
    where user_id = 'a11ce000-0000-4000-8000-000000000108'
  ) then
    raise exception '마이 트랙 시험 계정(a11ce000-...-108)이 없어요. 먼저 시험 계정을 만들어 주세요.';
  end if;
end;
$$;

-- 서울 기준 n일 전(음수면 n일 뒤) h시
create temporary table my_seed_times on commit drop as
select
  d.code,
  (date_trunc('day', now() at time zone 'Asia/Seoul') + d.day_offset * interval '1 day' + d.hour * interval '1 hour')
    at time zone 'Asia/Seoul' as starts_at
from (values
  ('M01', -8, 10),
  ('M02', -15, 19),
  ('M03', -3, 9),
  ('M04', -20, 7),
  ('M05', -5, 20),
  ('M06', -10, 18),
  ('M07', 4, 10),
  ('M08', -2, 19),
  ('M10', -1, 10),
  ('M11', -1, 18)
) as d(code, day_offset, hour)
union all
select
  'M09',
  (date_trunc('month', now() at time zone 'Asia/Seoul') - interval '10 days' + interval '10 hours')
    at time zone 'Asia/Seoul';

insert into public.matches (
  id, host_id, match_type, format, starts_at, ends_at, court_id, court_note,
  fee_per_person, capacity, ntrp_min, ntrp_max, status, origin,
  cancel_reason, canceled_at
)
select
  m.id::uuid, m.host_id::uuid, m.match_type, m.format, t.starts_at, t.starts_at + interval '2 hours',
  m.court_id::uuid, m.court_note, m.fee, m.capacity, m.ntrp_min, m.ntrp_max, m.status, m.origin,
  m.cancel_reason,
  case when m.status = 'CANCELED' then t.starts_at - interval '1 day' end
from (values
  ('M01', 'a11ce108-0000-4000-8000-000000000001', '5eed0000-0000-4000-8000-000000000002', 'RANKING', 'SINGLES',
    'c0000000-0000-4000-8000-000000000003', '3번 코트', 10000, 2, 2.5, 3.5, 'OPEN', 'HOST', null),
  ('M02', 'a11ce108-0000-4000-8000-000000000002', 'a11ce000-0000-4000-8000-000000000108', 'RANKING', 'DOUBLES',
    'c0000000-0000-4000-8000-000000000004', null, 15000, 4, 2.5, null, 'OPEN', 'HOST', null),
  ('M03', 'a11ce108-0000-4000-8000-000000000003', '5eed0000-0000-4000-8000-000000000004', 'GENERAL', 'MIXED_DOUBLES',
    'c0000000-0000-4000-8000-000000000013', null, 20000, 4, 2.0, null, 'OPEN', 'HOST', null),
  ('M04', 'a11ce108-0000-4000-8000-000000000004', '5eed0000-0000-4000-8000-000000000003', 'RALLY', 'RALLY',
    'c0000000-0000-4000-8000-000000000012', null, 8000, 2, null, null, 'OPEN', 'PROPOSAL', null),
  ('M05', 'a11ce108-0000-4000-8000-000000000005', '5eed0000-0000-4000-8000-000000000006', 'RANKING', 'SINGLES',
    'c0000000-0000-4000-8000-000000000001', null, 10000, 2, 2.5, 3.5, 'CANCELED', 'HOST', 'WEATHER'),
  ('M06', 'a11ce108-0000-4000-8000-000000000006', 'a11ce000-0000-4000-8000-000000000108', 'GENERAL', 'DOUBLES',
    'c0000000-0000-4000-8000-000000000003', null, 12000, 4, 2.0, null, 'CANCELED', 'HOST', 'NOT_ENOUGH_PLAYERS'),
  ('M07', 'a11ce108-0000-4000-8000-000000000007', 'a11ce000-0000-4000-8000-000000000108', 'GENERAL', 'DOUBLES',
    'c0000000-0000-4000-8000-000000000003', '2번 코트', 20000, 4, 2.0, null, 'OPEN', 'HOST', null),
  ('M08', 'a11ce108-0000-4000-8000-000000000008', 'a11ce000-0000-4000-8000-000000000108', 'RANKING', 'SINGLES',
    'c0000000-0000-4000-8000-000000000010', null, 10000, 2, 2.5, 3.5, 'OPEN', 'HOST', null),
  ('M09', 'a11ce108-0000-4000-8000-000000000009', '5eed0000-0000-4000-8000-000000000004', 'RANKING', 'SINGLES',
    'c0000000-0000-4000-8000-000000000007', null, 10000, 2, 2.0, 3.0, 'OPEN', 'HOST', null),
  ('M10', 'a11ce108-0000-4000-8000-000000000010', 'a11ce000-0000-4000-8000-000000000108', 'RANKING', 'SINGLES',
    'c0000000-0000-4000-8000-000000000003', null, 10000, 2, 2.5, 3.5, 'OPEN', 'HOST', null),
  ('M11', 'a11ce108-0000-4000-8000-000000000011', '5eed0000-0000-4000-8000-000000000008', 'RANKING', 'SINGLES',
    'c0000000-0000-4000-8000-000000000004', null, 10000, 2, 2.5, 3.5, 'OPEN', 'HOST', null)
) as m(code, id, host_id, match_type, format, court_id, court_note, fee, capacity, ntrp_min, ntrp_max, status, origin, cancel_reason)
join my_seed_times t on t.code = m.code
on conflict (id) do nothing;

-- 참가자. 취소된 참가는 매치가 취소된 시각에 함께 취소된 것으로 둡니다.
insert into public.match_participants (match_id, user_id, status, source, status_changed_at, created_at)
select
  p.match_id::uuid,
  p.user_id::uuid,
  p.status,
  p.source,
  case
    when p.status = 'CANCELED' then mt.canceled_at
    else mt.starts_at - interval '2 days'
  end,
  mt.starts_at - interval '3 days'
from (values
  ('a11ce108-0000-4000-8000-000000000001', '5eed0000-0000-4000-8000-000000000002', 'CONFIRMED', 'HOST'),
  ('a11ce108-0000-4000-8000-000000000001', 'a11ce000-0000-4000-8000-000000000108', 'CONFIRMED', 'APPLICATION'),
  ('a11ce108-0000-4000-8000-000000000002', 'a11ce000-0000-4000-8000-000000000108', 'CONFIRMED', 'HOST'),
  ('a11ce108-0000-4000-8000-000000000002', '5eed0000-0000-4000-8000-000000000001', 'CONFIRMED', 'APPLICATION'),
  ('a11ce108-0000-4000-8000-000000000002', '5eed0000-0000-4000-8000-000000000003', 'CONFIRMED', 'APPLICATION'),
  ('a11ce108-0000-4000-8000-000000000002', '5eed0000-0000-4000-8000-000000000005', 'CONFIRMED', 'APPLICATION'),
  ('a11ce108-0000-4000-8000-000000000003', '5eed0000-0000-4000-8000-000000000004', 'CONFIRMED', 'HOST'),
  ('a11ce108-0000-4000-8000-000000000003', 'a11ce000-0000-4000-8000-000000000108', 'CONFIRMED', 'APPLICATION'),
  ('a11ce108-0000-4000-8000-000000000003', '5eed0000-0000-4000-8000-000000000005', 'CONFIRMED', 'APPLICATION'),
  ('a11ce108-0000-4000-8000-000000000003', '5eed0000-0000-4000-8000-000000000006', 'CONFIRMED', 'APPLICATION'),
  ('a11ce108-0000-4000-8000-000000000004', '5eed0000-0000-4000-8000-000000000003', 'CONFIRMED', 'HOST'),
  ('a11ce108-0000-4000-8000-000000000004', 'a11ce000-0000-4000-8000-000000000108', 'CONFIRMED', 'PROPOSAL'),
  ('a11ce108-0000-4000-8000-000000000005', '5eed0000-0000-4000-8000-000000000006', 'CANCELED', 'HOST'),
  ('a11ce108-0000-4000-8000-000000000005', 'a11ce000-0000-4000-8000-000000000108', 'CANCELED', 'APPLICATION'),
  ('a11ce108-0000-4000-8000-000000000006', 'a11ce000-0000-4000-8000-000000000108', 'CANCELED', 'HOST'),
  ('a11ce108-0000-4000-8000-000000000006', '5eed0000-0000-4000-8000-000000000007', 'CANCELED', 'APPLICATION'),
  ('a11ce108-0000-4000-8000-000000000007', 'a11ce000-0000-4000-8000-000000000108', 'CONFIRMED', 'HOST'),
  ('a11ce108-0000-4000-8000-000000000007', '5eed0000-0000-4000-8000-000000000002', 'CONFIRMED', 'APPLICATION'),
  ('a11ce108-0000-4000-8000-000000000008', 'a11ce000-0000-4000-8000-000000000108', 'CONFIRMED', 'HOST'),
  ('a11ce108-0000-4000-8000-000000000008', '5eed0000-0000-4000-8000-000000000001', 'CONFIRMED', 'APPLICATION'),
  ('a11ce108-0000-4000-8000-000000000009', '5eed0000-0000-4000-8000-000000000004', 'CONFIRMED', 'HOST'),
  ('a11ce108-0000-4000-8000-000000000009', 'a11ce000-0000-4000-8000-000000000108', 'CONFIRMED', 'APPLICATION'),
  ('a11ce108-0000-4000-8000-000000000010', 'a11ce000-0000-4000-8000-000000000108', 'CONFIRMED', 'HOST'),
  ('a11ce108-0000-4000-8000-000000000011', '5eed0000-0000-4000-8000-000000000008', 'CONFIRMED', 'HOST'),
  ('a11ce108-0000-4000-8000-000000000011', 'a11ce000-0000-4000-8000-000000000108', 'CONFIRMED', 'APPLICATION')
) as p(match_id, user_id, status, source)
join public.matches mt on mt.id = p.match_id::uuid
on conflict (match_id, user_id) do nothing;

-- 확정된 결과 (M01: 내가 6:4로 이김, M02: 내 팀이 3:6으로 짐, M09: 지난달 내가 6:2로 이김)
insert into public.match_results (
  id, match_id, submitted_by, team_a, team_b, team_a_games, team_b_games, winner_team,
  status, submitted_at, confirm_by, confirmed_at, confirmed_by
)
select
  r.id::uuid, r.match_id::uuid, r.submitted_by::uuid, r.team_a::uuid[], r.team_b::uuid[],
  r.team_a_games::integer[], r.team_b_games::integer[], r.winner_team,
  'CONFIRMED', mt.ends_at + interval '1 hour', mt.ends_at + interval '49 hours',
  mt.ends_at + interval '3 hours', r.confirmed_by::uuid
from (values
  ('a11ce108-0000-4000-8000-000000000101', 'a11ce108-0000-4000-8000-000000000001',
    'a11ce000-0000-4000-8000-000000000108',
    '{a11ce000-0000-4000-8000-000000000108}', '{5eed0000-0000-4000-8000-000000000002}',
    '{6}', '{4}', 'A', '5eed0000-0000-4000-8000-000000000002'),
  ('a11ce108-0000-4000-8000-000000000102', 'a11ce108-0000-4000-8000-000000000002',
    'a11ce000-0000-4000-8000-000000000108',
    '{a11ce000-0000-4000-8000-000000000108,5eed0000-0000-4000-8000-000000000001}',
    '{5eed0000-0000-4000-8000-000000000003,5eed0000-0000-4000-8000-000000000005}',
    '{3}', '{6}', 'B', '5eed0000-0000-4000-8000-000000000003'),
  ('a11ce108-0000-4000-8000-000000000109', 'a11ce108-0000-4000-8000-000000000009',
    'a11ce000-0000-4000-8000-000000000108',
    '{a11ce000-0000-4000-8000-000000000108}', '{5eed0000-0000-4000-8000-000000000004}',
    '{6}', '{2}', 'A', '5eed0000-0000-4000-8000-000000000004')
) as r(id, match_id, submitted_by, team_a, team_b, team_a_games, team_b_games, winner_team, confirmed_by)
join public.matches mt on mt.id = r.match_id::uuid
on conflict (match_id) do nothing;

-- 랭킹 포인트 (회의 결정: 승 4, 패 1)
insert into public.ranking_points (
  user_id, match_id, result_id, played_at, season_month, outcome, base_points, points, opponent_ids
)
select
  p.user_id::uuid, p.match_id::uuid, p.result_id::uuid, mt.starts_at,
  date_trunc('month', mt.starts_at at time zone 'Asia/Seoul')::date,
  p.outcome, p.points, p.points, p.opponent_ids::uuid[]
from (values
  ('a11ce000-0000-4000-8000-000000000108', 'a11ce108-0000-4000-8000-000000000001',
    'a11ce108-0000-4000-8000-000000000101', 'WIN', 4, '{5eed0000-0000-4000-8000-000000000002}'),
  ('5eed0000-0000-4000-8000-000000000002', 'a11ce108-0000-4000-8000-000000000001',
    'a11ce108-0000-4000-8000-000000000101', 'LOSS', 1, '{a11ce000-0000-4000-8000-000000000108}'),
  ('a11ce000-0000-4000-8000-000000000108', 'a11ce108-0000-4000-8000-000000000002',
    'a11ce108-0000-4000-8000-000000000102', 'LOSS', 1,
    '{5eed0000-0000-4000-8000-000000000003,5eed0000-0000-4000-8000-000000000005}'),
  ('5eed0000-0000-4000-8000-000000000001', 'a11ce108-0000-4000-8000-000000000002',
    'a11ce108-0000-4000-8000-000000000102', 'LOSS', 1,
    '{5eed0000-0000-4000-8000-000000000003,5eed0000-0000-4000-8000-000000000005}'),
  ('5eed0000-0000-4000-8000-000000000003', 'a11ce108-0000-4000-8000-000000000002',
    'a11ce108-0000-4000-8000-000000000102', 'WIN', 4,
    '{a11ce000-0000-4000-8000-000000000108,5eed0000-0000-4000-8000-000000000001}'),
  ('5eed0000-0000-4000-8000-000000000005', 'a11ce108-0000-4000-8000-000000000002',
    'a11ce108-0000-4000-8000-000000000102', 'WIN', 4,
    '{a11ce000-0000-4000-8000-000000000108,5eed0000-0000-4000-8000-000000000001}'),
  ('a11ce000-0000-4000-8000-000000000108', 'a11ce108-0000-4000-8000-000000000009',
    'a11ce108-0000-4000-8000-000000000109', 'WIN', 4, '{5eed0000-0000-4000-8000-000000000004}'),
  ('5eed0000-0000-4000-8000-000000000004', 'a11ce108-0000-4000-8000-000000000009',
    'a11ce108-0000-4000-8000-000000000109', 'LOSS', 1, '{a11ce000-0000-4000-8000-000000000108}')
) as p(user_id, match_id, result_id, outcome, points, opponent_ids)
join public.matches mt on mt.id = p.match_id::uuid
on conflict (user_id, match_id) do nothing;

-- 받은 후기
insert into public.player_reviews (id, reviewee_id, reviewer_id, match_id, tags, created_at)
select
  v.id::uuid, 'a11ce000-0000-4000-8000-000000000108', v.reviewer_id::uuid, v.match_id::uuid,
  v.tags::text[], mt.ends_at + interval '1 day'
from (values
  ('a11ce108-0000-4000-8000-000000000201', '5eed0000-0000-4000-8000-000000000002',
    'a11ce108-0000-4000-8000-000000000001', '{PUNCTUAL,GOOD_MANNERS}'),
  ('a11ce108-0000-4000-8000-000000000202', '5eed0000-0000-4000-8000-000000000001',
    'a11ce108-0000-4000-8000-000000000002', '{LONG_RALLY}'),
  ('a11ce108-0000-4000-8000-000000000203', '5eed0000-0000-4000-8000-000000000005',
    'a11ce108-0000-4000-8000-000000000003', '{GOOD_MANNERS,FUN_TO_PLAY}'),
  ('a11ce108-0000-4000-8000-000000000204', '5eed0000-0000-4000-8000-000000000003',
    'a11ce108-0000-4000-8000-000000000004', '{PUNCTUAL}')
) as v(id, reviewer_id, match_id, tags)
join public.matches mt on mt.id = v.match_id::uuid
on conflict (id) do nothing;

-- 시험 계정의 선호 조건. 처음 한 번만 채웁니다(화면에서 바꾼 값은 그대로 둡니다).
update public.player_profiles
set activity_districts = '{마포구,서대문구}',
    preferred_time_slots = '{WEEKDAY_AFTERNOON,WEEKEND_MORNING}',
    preferred_formats = '{DOUBLES,RALLY}',
    accepts_proposals = true,
    updated_at = now()
where user_id = 'a11ce000-0000-4000-8000-000000000108'
  and cardinality(activity_districts) = 0
  and cardinality(preferred_time_slots) = 0
  and cardinality(preferred_formats) = 0;

commit;

-- 확인
select
  (select count(*) from public.matches where id::text like 'a11ce108-%') as matches,
  (select count(*) from public.match_participants where match_id::text like 'a11ce108-%') as participants,
  (select count(*) from public.match_results where id::text like 'a11ce108-%') as results,
  (select count(*) from public.ranking_points where match_id::text like 'a11ce108-%') as ranking_points,
  (select count(*) from public.player_reviews where id::text like 'a11ce108-%') as reviews;
