-- 결과 기록 화면(MCH-05) 시험 데이터: 시험 계정 fa-result(테스트결과)의 매치 13개
--
-- migration이 아닙니다. 실험용 DB(rallit-prototype-dev)에서만 실행합니다. 운영 DB에는 넣지 않습니다.
-- 먼저 migration 20261221170000_add_match_games, 20261221170100_refine_match_games,
-- 20261224130000_add_game_forfeits와 플레이어 탭 시드(player_tab_seed.sql)가 있어야 합니다.
-- 시험 계정 a11ce000-0000-4000-8000-000000000107(fa-result, 닉네임 테스트결과)과
-- a11ce000-0000-4000-8000-000000000110(fa-qa2, 닉네임 테스트검수이)도 먼저 있어야 합니다.
-- 이 계정들은 이 저장소의 스크립트가 아니라 전체 앱 작업용 시험 계정을 만들 때 함께 만듭니다.
-- 대상은 이 시험 계정과 시드 플레이어(5eed0000-)뿐입니다.
--
-- 여러 번 실행해도 됩니다. 매치는 고정 id와 on conflict로 처음 한 번만 만들고(시각은 처음 실행 기준),
-- 1, 6, 7번 매치는 실행할 때마다 게임을 비워(삭제 표시) 빈 화면부터 다시 시험할 수 있게 합니다.
--
-- 1. 랭킹 복식(테스트결과·하린 vs 민준·지우): 1시간 전에 끝남, 게임 없음 -> 결과 기록 할 일, 빈 화면.
--    끝나고 2시간이 지나면 봇(rallit-mock-bot)이 60% 확률로 게임을 기록할 수 있습니다.
-- 2. 일반 단식(테스트결과 vs 서아): 30분 전에 끝남, 게임 없음 -> 결과 기록 할 일(포인트 없음).
-- 3. 랭킹 단식(테스트결과 vs 예준): 하루 전에 끝남, 예준이 게임 2개를 기록함 -> 게임 목록, 수정 가능.
--    결과 화면을 보기 전에는 매치 현황에 결과 확인 요청 카드가 보입니다.
-- 4. 랭킹 단식(테스트결과 vs 수아): 5일 전에 끝남, 게임 1개 -> 화면을 열면 확정되고 승리 4P.
-- 5. 랭킹 단식(테스트결과 vs 도윤): 내일 시작 -> 아직 기록할 수 없음.
-- 6. 랭킹 복식(테스트결과·테스트검수이·하린·민준): 1시간 전에 끝남, 게임 없음 -> 기권 자동 채우기, 두 사람이 함께 고치기.
-- 7. 랭킹 단식(테스트결과 vs 테스트검수이): 1시간 전에 끝남, 게임 없음.
-- 8. 랭킹 복식(6번과 같은 네 명): 5일 전에 끝남, 게임 2개, 민준은 기록 없음, 하린은 기권
--    -> 화면을 열면 확정되고 민준 노쇼 -3P, 하린 기권 -3P.
-- 9. 랭킹 단식(테스트결과 vs 수아): 6일 전에 끝남, 게임 없음 -> 무효, 포인트 없음.
-- 10. 일반 단식(테스트결과가 연 매치): 4일 전, 취소됨 -> 지난 매치에서 누르면 매치 관리(MCH-02-08).
-- 11. 일반 단식(서아가 연 매치): 4일 전, 취소됨 -> 지난 매치에서 누르면 현황(MCH-04-05).
-- 12. 일반 단식(테스트결과 혼자): 7일 전에 끝남 -> 열리지 않은 매치.
-- 13. 일반 복식(6번과 같은 네 명): 8일 전에 끝남, 게임 1개, 민준은 기록 없음 -> 포인트 없이 노쇼만 표시.

begin;

create temporary table result_seed_matches (
  n integer primary key,
  host_id uuid not null,
  match_type text not null,
  format text not null,
  starts_at timestamptz not null,
  court_id uuid not null,
  players uuid[] not null,
  canceled boolean not null default false
) on commit drop;

insert into result_seed_matches (n, host_id, match_type, format, starts_at, court_id, players) values
  (1, 'a11ce000-0000-4000-8000-000000000107', 'RANKING', 'DOUBLES',
    date_trunc('hour', now()) - interval '3 hours', 'c0000000-0000-4000-8000-000000000003',
    '{a11ce000-0000-4000-8000-000000000107,5eed0000-0000-4000-8000-000000000001,5eed0000-0000-4000-8000-000000000002,5eed0000-0000-4000-8000-000000000003}'),
  (2, '5eed0000-0000-4000-8000-000000000004', 'GENERAL', 'SINGLES',
    date_trunc('hour', now()) - interval '2 hours 30 minutes', 'c0000000-0000-4000-8000-000000000004',
    '{5eed0000-0000-4000-8000-000000000004,a11ce000-0000-4000-8000-000000000107}'),
  (3, '5eed0000-0000-4000-8000-000000000005', 'RANKING', 'SINGLES',
    date_trunc('hour', now()) - interval '26 hours', 'c0000000-0000-4000-8000-000000000001',
    '{5eed0000-0000-4000-8000-000000000005,a11ce000-0000-4000-8000-000000000107}'),
  (4, 'a11ce000-0000-4000-8000-000000000107', 'RANKING', 'SINGLES',
    date_trunc('hour', now()) - interval '5 days', 'c0000000-0000-4000-8000-000000000002',
    '{a11ce000-0000-4000-8000-000000000107,5eed0000-0000-4000-8000-000000000006}'),
  (5, '5eed0000-0000-4000-8000-000000000007', 'RANKING', 'SINGLES',
    date_trunc('hour', now()) + interval '1 day', 'c0000000-0000-4000-8000-000000000003',
    '{5eed0000-0000-4000-8000-000000000007,a11ce000-0000-4000-8000-000000000107}'),
  (6, 'a11ce000-0000-4000-8000-000000000107', 'RANKING', 'DOUBLES',
    date_trunc('hour', now()) - interval '3 hours', 'c0000000-0000-4000-8000-000000000003',
    '{a11ce000-0000-4000-8000-000000000107,a11ce000-0000-4000-8000-000000000110,5eed0000-0000-4000-8000-000000000001,5eed0000-0000-4000-8000-000000000002}'),
  (7, 'a11ce000-0000-4000-8000-000000000107', 'RANKING', 'SINGLES',
    date_trunc('hour', now()) - interval '3 hours', 'c0000000-0000-4000-8000-000000000001',
    '{a11ce000-0000-4000-8000-000000000107,a11ce000-0000-4000-8000-000000000110}'),
  (8, 'a11ce000-0000-4000-8000-000000000107', 'RANKING', 'DOUBLES',
    date_trunc('hour', now()) - interval '5 days 4 hours', 'c0000000-0000-4000-8000-000000000003',
    '{a11ce000-0000-4000-8000-000000000107,a11ce000-0000-4000-8000-000000000110,5eed0000-0000-4000-8000-000000000001,5eed0000-0000-4000-8000-000000000002}'),
  (9, 'a11ce000-0000-4000-8000-000000000107', 'RANKING', 'SINGLES',
    date_trunc('hour', now()) - interval '6 days', 'c0000000-0000-4000-8000-000000000002',
    '{a11ce000-0000-4000-8000-000000000107,5eed0000-0000-4000-8000-000000000006}'),
  (10, 'a11ce000-0000-4000-8000-000000000107', 'GENERAL', 'SINGLES',
    date_trunc('hour', now()) - interval '4 days', 'c0000000-0000-4000-8000-000000000004',
    '{a11ce000-0000-4000-8000-000000000107,5eed0000-0000-4000-8000-000000000004}'),
  (11, '5eed0000-0000-4000-8000-000000000004', 'GENERAL', 'SINGLES',
    date_trunc('hour', now()) - interval '4 days 4 hours', 'c0000000-0000-4000-8000-000000000004',
    '{5eed0000-0000-4000-8000-000000000004,a11ce000-0000-4000-8000-000000000107}'),
  (12, 'a11ce000-0000-4000-8000-000000000107', 'GENERAL', 'SINGLES',
    date_trunc('hour', now()) - interval '7 days', 'c0000000-0000-4000-8000-000000000001',
    '{a11ce000-0000-4000-8000-000000000107}'),
  (13, 'a11ce000-0000-4000-8000-000000000107', 'GENERAL', 'DOUBLES',
    date_trunc('hour', now()) - interval '8 days', 'c0000000-0000-4000-8000-000000000002',
    '{a11ce000-0000-4000-8000-000000000107,a11ce000-0000-4000-8000-000000000110,5eed0000-0000-4000-8000-000000000001,5eed0000-0000-4000-8000-000000000002}');

update result_seed_matches set canceled = true where n in (10, 11);

insert into public.matches (
  id, host_id, match_type, format, starts_at, ends_at, court_id, fee_per_person,
  capacity, ntrp_min, ntrp_max, created_at, status, canceled_at, cancel_reason
)
select
  ('a11ce000-0107-4000-8000-' || lpad(s.n::text, 12, '0'))::uuid,
  s.host_id, s.match_type, s.format, s.starts_at, s.starts_at + interval '2 hours', s.court_id,
  10000, greatest(cardinality(s.players), 2), 2.5, 3.5, s.starts_at - interval '5 days',
  case when s.canceled then 'CANCELED' else 'OPEN' end,
  case when s.canceled then s.starts_at - interval '1 day' end,
  case when s.canceled then 'PERSONAL' end
from result_seed_matches s
on conflict (id) do nothing;

insert into public.match_participants (
  match_id, user_id, status, source, status_changed_at, created_at
)
select
  ('a11ce000-0107-4000-8000-' || lpad(s.n::text, 12, '0'))::uuid,
  u,
  'CONFIRMED',
  case when u = s.host_id then 'HOST' else 'APPLICATION' end,
  s.starts_at - interval '3 days',
  s.starts_at - interval '4 days'
from result_seed_matches s, unnest(s.players) as t(u)
on conflict do nothing;

-- 3번: 예준이 기록한 게임 2개(테스트결과 6:4 승, 3:6 패)
insert into public.match_games (
  id, match_id, winner_ids, loser_ids, winner_score, loser_score,
  created_by, updated_by, created_at, updated_at
)
select
  g.id, 'a11ce000-0107-4000-8000-000000000003', g.winners, g.losers, g.ws, g.ls,
  '5eed0000-0000-4000-8000-000000000005', '5eed0000-0000-4000-8000-000000000005',
  m.ends_at + g.after, m.ends_at + g.after
from (
  values
    ('a11ce000-0107-4000-8000-000000000031'::uuid,
      '{a11ce000-0000-4000-8000-000000000107}'::uuid[], '{5eed0000-0000-4000-8000-000000000005}'::uuid[],
      6, 4, interval '40 minutes'),
    ('a11ce000-0107-4000-8000-000000000032'::uuid,
      '{5eed0000-0000-4000-8000-000000000005}'::uuid[], '{a11ce000-0000-4000-8000-000000000107}'::uuid[],
      6, 3, interval '41 minutes')
) as g(id, winners, losers, ws, ls, after)
join public.matches m on m.id = 'a11ce000-0107-4000-8000-000000000003'
on conflict (id) do nothing;

-- 4번: 게임 1개(테스트결과 6:2 승). 기록 기간이 지나 화면을 열거나 자동 확정 작업이 돌면 확정됩니다.
insert into public.match_games (
  id, match_id, winner_ids, loser_ids, winner_score, loser_score,
  created_by, updated_by, created_at, updated_at
)
select
  'a11ce000-0107-4000-8000-000000000041', m.id,
  '{a11ce000-0000-4000-8000-000000000107}', '{5eed0000-0000-4000-8000-000000000006}', 6, 2,
  '5eed0000-0000-4000-8000-000000000006', '5eed0000-0000-4000-8000-000000000006',
  m.ends_at + interval '1 hour', m.ends_at + interval '1 hour'
from public.matches m
where m.id = 'a11ce000-0107-4000-8000-000000000004'
on conflict (id) do nothing;

-- 8번: 게임 2개. 하린은 두 번째 게임에서 기권했고 민준은 이름이 없습니다.
-- 13번: 게임 1개. 민준은 이름이 없습니다.
insert into public.match_games (
  id, match_id, winner_ids, loser_ids, forfeit_ids, winner_score, loser_score,
  created_by, updated_by, created_at, updated_at
)
select
  g.id, m.id, g.winners, g.losers, g.forfeits, g.ws, g.ls,
  'a11ce000-0000-4000-8000-000000000107', 'a11ce000-0000-4000-8000-000000000107', m.ends_at + g.after, m.ends_at + g.after
from (
  values
    ('a11ce000-0107-4000-8000-000000000081'::uuid, 'a11ce000-0107-4000-8000-000000000008'::uuid,
      '{a11ce000-0000-4000-8000-000000000107,a11ce000-0000-4000-8000-000000000110}'::uuid[], '{5eed0000-0000-4000-8000-000000000001}'::uuid[], '{}'::uuid[], 6, 4, interval '40 minutes'),
    ('a11ce000-0107-4000-8000-000000000082'::uuid, 'a11ce000-0107-4000-8000-000000000008'::uuid,
      '{a11ce000-0000-4000-8000-000000000107}'::uuid[], '{a11ce000-0000-4000-8000-000000000110,5eed0000-0000-4000-8000-000000000001}'::uuid[], '{5eed0000-0000-4000-8000-000000000001}'::uuid[],
      null, null, interval '41 minutes'),
    ('a11ce000-0107-4000-8000-000000000131'::uuid, 'a11ce000-0107-4000-8000-000000000013'::uuid,
      '{a11ce000-0000-4000-8000-000000000107,a11ce000-0000-4000-8000-000000000110}'::uuid[], '{5eed0000-0000-4000-8000-000000000001}'::uuid[], '{}'::uuid[], 6, 4, interval '40 minutes')
) as g(id, match_id, winners, losers, forfeits, ws, ls, after)
join public.matches m on m.id = g.match_id
on conflict (id) do nothing;

-- 1, 6, 7번: 실행할 때마다 빈 화면으로 되돌립니다(확정 전일 때만, 행은 지우지 않고 삭제 표시).
update public.match_games g
set deleted_at = now(), updated_at = now()
where g.match_id in (
    'a11ce000-0107-4000-8000-000000000001',
    'a11ce000-0107-4000-8000-000000000006',
    'a11ce000-0107-4000-8000-000000000007'
  )
  and g.deleted_at is null
  and not exists (
    select 1 from public.match_game_states s
    where s.match_id = g.match_id and s.confirmed_at is not null
  );

commit;
