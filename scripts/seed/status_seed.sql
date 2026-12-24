-- 매치 현황(MCH-01~04) 시험 데이터: 시험 계정 테스트현황(a11ce000-0000-4000-8000-000000000106)의 매치
--
-- migration이 아닙니다. 실험용 DB(rallit-prototype-dev)의 SQL Editor에서만 실행합니다. 운영 DB에는 넣지 않습니다.
-- supabase/migrations의 20261224120000_update_match_recruit_rules까지 적용돼 있어야 합니다.
--
-- 여러 번 실행해도 됩니다. 고정 id(a11ce106-0000-4000-8000-0000000000NN)의 매치와 그 참가 행을 지금 시각 기준으로
-- 다시 맞춥니다(on conflict do update). 다른 행은 건드리지 않습니다.
-- 참가자는 시험 계정과 시드 플레이어(5eed0000-)뿐입니다.
-- 실행할 때마다 알림 트리거(홈 트랙)가 상태가 바뀐 행을 보고 시험 계정과 시드 플레이어에게 앱 안 알림을 만들 수 있습니다.
-- 고정 매치가 지난 뒤 다시 실행하면 참여 기록 처리 표시(participation_recorded_at)를 지워 다시 기록되게 합니다.
--
-- 만드는 매치(시각은 서울 기준, 오늘부터 며칠 뒤)
--   01 내가 연 매치, 모집중, 새 신청 3명(MCH-02-01)
--   02 내가 연 매치, 1차 모집 마감이 지났는데 정원 미달(MCH-02-06)
--   03 내가 연 매치, 취소함(MCH-02-08)
--   04 신청한 매치, 수락 대기(MCH-03-01). 봇이 반응하지 않게 is_demo 표시
--   05 신청한 매치, 수락 대기. 봇(시드 호스트)이 10분~3시간 안에 수락하거나 거절합니다
--   06 신청한 매치, 참가 확정(MCH-03-05)
--   07 제안을 수락한 매치, 참가 확정(MCH-04-01b)
--   08 호스트가 취소한 매치(MCH-04-05)
--   09 거절된 신청, 10 만료된 신청(참여 대기의 '만료된 신청')
--   11 내가 연 매치, 새 신청 없음(MCH-02-05)
--   12 신청한 매치, 참가 확정인데 정원 미달(신청 현황의 인원 미달 안내)
--   13 내가 연 매치, 정원이 차서 매치 확정(MCH-02-09)

begin;

create temporary table status_fixture (
  n integer primary key,
  host_id uuid not null,
  match_type text not null,
  format text not null,
  day_offset integer not null,
  start_hour integer not null,
  court_id uuid not null,
  court_note text,
  fee integer not null,
  capacity integer not null,
  ntrp_min numeric,
  ntrp_max numeric,
  -- 모집 마감: 지금부터 몇 시간 뒤(음수면 지남). null이면 시작 시각
  closes_in_hours integer,
  canceled boolean not null,
  cancel_reason text
) on commit drop;

insert into status_fixture values
  (1, 'a11ce000-0000-4000-8000-000000000106', 'GENERAL', 'DOUBLES', 3, 19, 'c0000000-0000-4000-8000-000000000002', '3번 코트', 20000, 4, 2.5, null, 48, false, null),
  (2, 'a11ce000-0000-4000-8000-000000000106', 'GENERAL', 'DOUBLES', 1, 20, 'c0000000-0000-4000-8000-000000000003', null, 15000, 4, null, null, -1, false, null),
  (3, 'a11ce000-0000-4000-8000-000000000106', 'GENERAL', 'SINGLES', 4, 14, 'c0000000-0000-4000-8000-000000000002', '3번 코트', 0, 2, 3.0, 3.0, null, true, 'NOT_ENOUGH_PLAYERS'),
  (4, '5eed0000-0000-4000-8000-000000000001', 'GENERAL', 'SINGLES', 2, 18, 'c0000000-0000-4000-8000-000000000004', null, 10000, 2, 3.0, 3.5, null, false, null),
  (5, '5eed0000-0000-4000-8000-000000000002', 'GENERAL', 'DOUBLES', 5, 10, 'c0000000-0000-4000-8000-000000000003', null, 12000, 4, 2.5, null, null, false, null),
  (6, '5eed0000-0000-4000-8000-000000000005', 'RANKING', 'SINGLES', 2, 20, 'c0000000-0000-4000-8000-000000000003', null, 0, 2, 3.0, 3.0, null, false, null),
  (7, '5eed0000-0000-4000-8000-000000000006', 'RALLY', 'RALLY', 6, 9, 'c0000000-0000-4000-8000-000000000001', null, 8000, 2, null, null, null, false, null),
  (8, '5eed0000-0000-4000-8000-000000000007', 'GENERAL', 'SINGLES', 3, 14, 'c0000000-0000-4000-8000-000000000007', null, 10000, 2, 3.0, 3.0, null, true, 'NOT_ENOUGH_PLAYERS'),
  (9, '5eed0000-0000-4000-8000-000000000008', 'GENERAL', 'SINGLES', 4, 19, 'c0000000-0000-4000-8000-000000000014', null, 10000, 2, null, null, null, false, null),
  (10, '5eed0000-0000-4000-8000-000000000001', 'GENERAL', 'SINGLES', 3, 10, 'c0000000-0000-4000-8000-000000000010', null, 0, 2, null, null, null, false, null),
  (11, 'a11ce000-0000-4000-8000-000000000106', 'GENERAL', 'SINGLES', 7, 19, 'c0000000-0000-4000-8000-000000000001', null, 0, 2, null, null, null, false, null),
  (12, '5eed0000-0000-4000-8000-000000000003', 'GENERAL', 'DOUBLES', 1, 21, 'c0000000-0000-4000-8000-000000000002', null, 12000, 4, 2.5, null, -1, false, null),
  (13, 'a11ce000-0000-4000-8000-000000000106', 'GENERAL', 'SINGLES', 8, 14, 'c0000000-0000-4000-8000-000000000002', '3번 코트', 10000, 2, 3.0, 3.0, null, false, null);

insert into public.matches (
  id, host_id, match_type, format, starts_at, ends_at, court_id, court_note, fee_per_person,
  capacity, ntrp_min, ntrp_max, status, origin, recruit_closes_at, cancel_reason, canceled_at,
  is_demo, created_at
)
select
  ('a11ce106-0000-4000-8000-' || lpad(f.n::text, 12, '0'))::uuid,
  f.host_id,
  f.match_type,
  f.format,
  (date_trunc('day', now() at time zone 'Asia/Seoul') + make_interval(days => f.day_offset, hours => f.start_hour))
    at time zone 'Asia/Seoul',
  (date_trunc('day', now() at time zone 'Asia/Seoul') + make_interval(days => f.day_offset, hours => f.start_hour + 2))
    at time zone 'Asia/Seoul',
  f.court_id,
  f.court_note,
  f.fee,
  f.capacity,
  f.ntrp_min,
  f.ntrp_max,
  case when f.canceled then 'CANCELED' else 'OPEN' end,
  case when f.n = 7 then 'PROPOSAL' else 'HOST' end,
  case when f.closes_in_hours is not null then now() + make_interval(hours => f.closes_in_hours) end,
  f.cancel_reason,
  case when f.canceled then now() - interval '2 hours' end,
  false,
  -- 1차 마감보다 먼저 연 매치여야 인원 미달 처리를 합니다.
  now() - interval '4 days'
from status_fixture f
on conflict (id) do update set
  host_id = excluded.host_id,
  match_type = excluded.match_type,
  format = excluded.format,
  starts_at = excluded.starts_at,
  ends_at = excluded.ends_at,
  court_id = excluded.court_id,
  court_note = excluded.court_note,
  fee_per_person = excluded.fee_per_person,
  capacity = excluded.capacity,
  ntrp_min = excluded.ntrp_min,
  ntrp_max = excluded.ntrp_max,
  status = excluded.status,
  origin = excluded.origin,
  recruit_closes_at = excluded.recruit_closes_at,
  recruit_male = null,
  recruit_female = null,
  cancel_reason = excluded.cancel_reason,
  cancel_reason_detail = null,
  canceled_at = excluded.canceled_at,
  created_at = excluded.created_at,
  underfilled_at = null,
  underfilled_extended_at = null,
  underfilled_reminded_at = null,
  participation_recorded_at = null;

-- 참가 행: (매치 번호, 사용자, 상태, 경로, 몇 분 전에 상태가 바뀌었는지, 봇 제외 표시)
create temporary table status_fixture_people (
  n integer not null,
  user_id uuid not null,
  status text not null,
  source text not null,
  minutes_ago integer not null,
  is_demo boolean not null
) on commit drop;

insert into status_fixture_people values
  (1, 'a11ce000-0000-4000-8000-000000000106', 'CONFIRMED', 'HOST', 2880, true),
  (1, '5eed0000-0000-4000-8000-000000000002', 'CONFIRMED', 'APPLICATION', 600, true),
  (1, '5eed0000-0000-4000-8000-000000000003', 'PENDING', 'APPLICATION', 120, true),
  (1, '5eed0000-0000-4000-8000-000000000005', 'PENDING', 'APPLICATION', 30, true),
  (1, '5eed0000-0000-4000-8000-000000000006', 'PENDING', 'APPLICATION', 300, true),
  (2, 'a11ce000-0000-4000-8000-000000000106', 'CONFIRMED', 'HOST', 2880, true),
  (2, '5eed0000-0000-4000-8000-000000000007', 'CONFIRMED', 'APPLICATION', 900, true),
  (2, '5eed0000-0000-4000-8000-000000000008', 'PENDING', 'APPLICATION', 180, true),
  (3, 'a11ce000-0000-4000-8000-000000000106', 'CONFIRMED', 'HOST', 4320, true),
  (3, '5eed0000-0000-4000-8000-000000000004', 'CONFIRMED', 'APPLICATION', 1440, true),
  (4, '5eed0000-0000-4000-8000-000000000001', 'CONFIRMED', 'HOST', 4320, true),
  (4, 'a11ce000-0000-4000-8000-000000000106', 'PENDING', 'APPLICATION', 84, true),
  (5, '5eed0000-0000-4000-8000-000000000002', 'CONFIRMED', 'HOST', 4320, false),
  (5, '5eed0000-0000-4000-8000-000000000003', 'CONFIRMED', 'APPLICATION', 2000, false),
  (5, 'a11ce000-0000-4000-8000-000000000106', 'PENDING', 'APPLICATION', 5, false),
  (6, '5eed0000-0000-4000-8000-000000000005', 'CONFIRMED', 'HOST', 4320, true),
  (6, 'a11ce000-0000-4000-8000-000000000106', 'CONFIRMED', 'APPLICATION', 1500, true),
  (7, '5eed0000-0000-4000-8000-000000000006', 'CONFIRMED', 'HOST', 2000, true),
  (7, 'a11ce000-0000-4000-8000-000000000106', 'CONFIRMED', 'PROPOSAL', 2000, true),
  (8, '5eed0000-0000-4000-8000-000000000007', 'CONFIRMED', 'HOST', 4320, true),
  (8, 'a11ce000-0000-4000-8000-000000000106', 'CONFIRMED', 'APPLICATION', 3000, true),
  (9, '5eed0000-0000-4000-8000-000000000008', 'CONFIRMED', 'HOST', 4320, true),
  (9, 'a11ce000-0000-4000-8000-000000000106', 'REJECTED', 'APPLICATION', 1440, true),
  (10, '5eed0000-0000-4000-8000-000000000001', 'CONFIRMED', 'HOST', 6000, true),
  (10, 'a11ce000-0000-4000-8000-000000000106', 'EXPIRED', 'APPLICATION', 2880, true),
  (11, 'a11ce000-0000-4000-8000-000000000106', 'CONFIRMED', 'HOST', 600, true),
  (12, '5eed0000-0000-4000-8000-000000000003', 'CONFIRMED', 'HOST', 4320, true),
  (12, 'a11ce000-0000-4000-8000-000000000106', 'CONFIRMED', 'APPLICATION', 1500, true),
  (13, 'a11ce000-0000-4000-8000-000000000106', 'CONFIRMED', 'HOST', 2880, true),
  (13, '5eed0000-0000-4000-8000-000000000004', 'CONFIRMED', 'APPLICATION', 600, true);

insert into public.match_participants (
  match_id, user_id, status, source, payment_due_at, paid_at, status_changed_at, created_at, is_demo
)
select
  ('a11ce106-0000-4000-8000-' || lpad(p.n::text, 12, '0'))::uuid,
  p.user_id,
  p.status,
  p.source,
  null,
  null,
  now() - make_interval(mins => p.minutes_ago),
  now() - make_interval(mins => p.minutes_ago),
  p.is_demo
from status_fixture_people p
on conflict (match_id, user_id) do update set
  status = excluded.status,
  source = excluded.source,
  payment_due_at = null,
  paid_at = null,
  status_changed_at = excluded.status_changed_at,
  is_demo = excluded.is_demo;

-- 시험 중에 다른 사람을 더했으면(신청 되돌리기 등) 고정 매치에서 목록에 없는 시드 참가자는 뺍니다.
delete from public.match_participants mp
where mp.match_id in (
    select ('a11ce106-0000-4000-8000-' || lpad(f.n::text, 12, '0'))::uuid from status_fixture f
  )
  and mp.user_id::text like '5eed0000-%'
  and not exists (
    select 1 from status_fixture_people p
    where ('a11ce106-0000-4000-8000-' || lpad(p.n::text, 12, '0'))::uuid = mp.match_id
      and p.user_id = mp.user_id
  );

select
  (select count(*) from public.matches where id::text like 'a11ce106-%') as matches,
  (select count(*) from public.match_participants where match_id::text like 'a11ce106-%') as participants;

commit;
