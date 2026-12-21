-- 결과 기록 화면(MCH-05) 시험 데이터: 시험 계정 fa-result(테스트결과)의 매치 5개
--
-- migration이 아닙니다. 실험용 DB(rallit-prototype-dev)에서만 실행합니다. 운영 DB에는 넣지 않습니다.
-- 먼저 migration 20261221170000_add_match_games, 20261221170100_refine_match_games와
-- 플레이어 탭 시드(player_tab_seed.sql)가 있어야 합니다.
-- 시험 계정 a11ce000-0000-4000-8000-000000000107(fa-result, 닉네임 테스트결과)도 먼저 있어야 합니다.
-- 이 계정은 이 저장소의 스크립트가 아니라 전체 앱 작업용 시험 계정을 만들 때 함께 만듭니다.
-- 대상은 이 시험 계정과 시드 플레이어(5eed0000-)뿐입니다.
--
-- 여러 번 실행해도 됩니다. 매치는 고정 id와 on conflict로 처음 한 번만 만들고(시각은 처음 실행 기준),
-- 1번 매치는 실행할 때마다 게임과 기권·노쇼를 비워(삭제 표시) 빈 화면부터 다시 시험할 수 있게 합니다.
--
-- 1. 랭킹 복식(테스트결과·하린 vs 민준·지우): 1시간 전에 끝남, 게임 없음 -> 결과 기록 할 일, 빈 화면.
--    끝나고 2시간이 지나면 봇(rallit-mock-bot)이 60% 확률로 게임을 기록할 수 있습니다.
-- 2. 일반 단식(테스트결과 vs 서아): 30분 전에 끝남, 게임 없음 -> 결과 기록 할 일(기권 링크 없음).
-- 3. 랭킹 단식(테스트결과 vs 예준): 하루 전에 끝남, 예준이 게임 2개를 기록함 -> 게임 목록, 수정 가능.
--    결과 화면을 보기 전에는 매치 현황에 결과 확인 요청 카드가 보입니다.
-- 4. 랭킹 단식(테스트결과 vs 수아): 5일 전에 끝남, 게임 1개 -> 화면을 열면 확정되고 승리 4P.
-- 5. 랭킹 단식(테스트결과 vs 도윤): 내일 시작 -> 아직 기록할 수 없음.

begin;

create temporary table result_seed_matches (
  n integer primary key,
  host_id uuid not null,
  match_type text not null,
  format text not null,
  starts_at timestamptz not null,
  court_id uuid not null,
  players uuid[] not null
) on commit drop;

insert into result_seed_matches values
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
    '{5eed0000-0000-4000-8000-000000000007,a11ce000-0000-4000-8000-000000000107}');

insert into public.matches (
  id, host_id, match_type, format, starts_at, ends_at, court_id, fee_per_person,
  capacity, ntrp_min, ntrp_max, created_at
)
select
  ('a11ce000-0107-4000-8000-00000000000' || s.n)::uuid,
  s.host_id, s.match_type, s.format, s.starts_at, s.starts_at + interval '2 hours', s.court_id,
  10000, cardinality(s.players), 2.5, 3.5, s.starts_at - interval '5 days'
from result_seed_matches s
on conflict (id) do nothing;

insert into public.match_participants (
  match_id, user_id, status, source, status_changed_at, created_at
)
select
  ('a11ce000-0107-4000-8000-00000000000' || s.n)::uuid,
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

-- 1번: 실행할 때마다 빈 화면으로 되돌립니다(확정 전일 때만, 행은 지우지 않고 삭제 표시).
update public.match_games
set deleted_at = now(), updated_at = now()
where match_id = 'a11ce000-0107-4000-8000-000000000001' and deleted_at is null
  and not exists (
    select 1 from public.match_game_states s
    where s.match_id = 'a11ce000-0107-4000-8000-000000000001' and s.confirmed_at is not null
  );
update public.match_game_states
set forfeit_ids = '{}', updated_at = now()
where match_id = 'a11ce000-0107-4000-8000-000000000001' and confirmed_at is null;

commit;
