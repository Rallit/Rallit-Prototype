-- 홈·매치 상세·알림 화면(HOME-01, HOME-02, HOME-05) 시험 데이터: 시험 계정 fa-home의 매치 2개와 알림 4개
--
-- migration이 아닙니다. 실험용 DB(rallit-prototype-dev)에서만 실행합니다. 운영 DB에는 넣지 않습니다.
-- 먼저 migration 20261221121000_add_notification_triggers와 플레이어 탭 시드(player_tab_seed.sql)가 있어야 합니다.
-- 대상은 시험 계정 a11ce000-0000-4000-8000-000000000102와 시드 플레이어(5eed0000-)뿐입니다.
--
-- 여러 번 실행해도 됩니다. 매치, 참가, 알림은 고정 id로 넣고, 다시 실행하면 경기 시각(실행한 날 기준),
-- 참가 상태, 알림 시각과 읽음 상태를 처음처럼 되돌립니다. 지우는 SQL은 없습니다.
-- 트리거가 알림을 따로 만들지 않게 세 가지를 지킵니다.
-- - 매치는 취소 상태로 넣은 뒤 모집 중으로 바꿉니다. 매치 열기 추천 알림은 모집 중으로 새로 넣을 때만 나갑니다.
-- - 알림을 참가보다 먼저 넣습니다. 정원 참(확정) 알림은 같은 매치에 한 번만 만듭니다.
-- - 신청은 호스트 본인이 바꾼 것으로 보이게 해서(request.jwt.claim.sub) 신청 받음 알림이 겹치지 않게 합니다.
--
-- 1. 내가 연 매치(복식, 사흘 뒤 19시): 민준이 신청해 수락 대기 -> 상세 버튼 [매치 관리하기], 신청 알림.
-- 2. 제안으로 잡힌 매치(단식, 내일 10시, 도윤과 확정) -> 상세 버튼 [신청 현황 보기], 전날 알림, 확정 알림.
-- 알림: 오늘 3개(신청 받음, 내일 경기, 매치 추천)는 안 읽음, 이틀 전 확정 알림 1개는 읽음.

begin;

insert into public.matches (
  id, host_id, match_type, format, starts_at, ends_at, court_id, fee_per_person,
  capacity, ntrp_min, ntrp_max, origin, recruit_closes_at, status, created_at
)
select
  m.id, m.host_id, m.match_type, m.format, m.starts_at, m.starts_at + interval '2 hours',
  m.court_id, m.fee, m.capacity, m.ntrp_min, m.ntrp_max, m.origin,
  m.starts_at - interval '1 day', 'CANCELED', now() - interval '1 day'
from (
  values
    ('a11ce000-0102-4000-8000-000000000001'::uuid,
      'a11ce000-0000-4000-8000-000000000102'::uuid, 'GENERAL', 'DOUBLES',
      ((now() at time zone 'Asia/Seoul')::date + 3 + time '19:00') at time zone 'Asia/Seoul',
      'c0000000-0000-4000-8000-000000000003'::uuid, 15000, 4, 2.5, 3.5, 'HOST'),
    ('a11ce000-0102-4000-8000-000000000002'::uuid,
      '5eed0000-0000-4000-8000-000000000007'::uuid, 'GENERAL', 'SINGLES',
      ((now() at time zone 'Asia/Seoul')::date + 1 + time '10:00') at time zone 'Asia/Seoul',
      'c0000000-0000-4000-8000-000000000002'::uuid, 0, 2, null, null, 'PROPOSAL')
) as m(id, host_id, match_type, format, starts_at, court_id, fee, capacity, ntrp_min, ntrp_max, origin)
on conflict (id) do update
set starts_at = excluded.starts_at,
  ends_at = excluded.ends_at,
  recruit_closes_at = excluded.recruit_closes_at,
  participation_recorded_at = null;

-- 모집 중으로 바꿉니다(이미 모집 중이면 그대로). 모집 중으로 바뀌는 것은 알림을 만들지 않습니다.
update public.matches
set status = 'OPEN', cancel_reason = null, cancel_reason_detail = null, canceled_at = null
where id in ('a11ce000-0102-4000-8000-000000000001', 'a11ce000-0102-4000-8000-000000000002')
  and status <> 'OPEN';

-- 알림 4개. 실행할 때마다 시각과 읽음 상태를 처음처럼 되돌립니다.
insert into public.notifications (
  id, user_id, category, type, title, body, actor_id, match_id, read_at, created_at
)
values
  ('a11ce000-0102-4000-8000-0000000000a1', 'a11ce000-0000-4000-8000-000000000102',
    'HOSTING', 'APPLICATION_RECEIVED', '민준님이 매치를 신청했어요',
    private.notification_match_summary('a11ce000-0102-4000-8000-000000000001'),
    '5eed0000-0000-4000-8000-000000000002', 'a11ce000-0102-4000-8000-000000000001',
    null, now() - interval '20 minutes'),
  ('a11ce000-0102-4000-8000-0000000000a2', 'a11ce000-0000-4000-8000-000000000102',
    'PARTICIPATION', 'MATCH_REMINDER', '내일 10시', '장충 테니스장',
    '5eed0000-0000-4000-8000-000000000007', 'a11ce000-0102-4000-8000-000000000002',
    null, now() - interval '5 minutes'),
  ('a11ce000-0102-4000-8000-0000000000a4', 'a11ce000-0000-4000-8000-000000000102',
    'PARTICIPATION', 'MATCH_CONFIRMED', '매치가 확정됐어요',
    private.notification_match_summary('a11ce000-0102-4000-8000-000000000002'),
    null, 'a11ce000-0102-4000-8000-000000000002',
    now() - interval '47 hours', now() - interval '2 days')
on conflict (id) do update
set title = excluded.title,
  body = excluded.body,
  actor_id = excluded.actor_id,
  match_id = excluded.match_id,
  read_at = excluded.read_at,
  created_at = excluded.created_at;

-- 추천 알림은 지금 모집 중인 시드 매치 중 가장 이른 것(내일 이후 시작)을 가리킵니다.
insert into public.notifications (
  id, user_id, category, type, title, body, actor_id, match_id, read_at, created_at
)
select
  'a11ce000-0102-4000-8000-0000000000a3', 'a11ce000-0000-4000-8000-000000000102',
  'RECOMMENDATION', 'MATCH_RECOMMENDED', '새 매치 추천이 있어요',
  private.notification_time_label(mc.starts_at) || ' ' || mc.court_name
    || ' · ' || private.notification_format_label(mc.format, mc.same_gender_only, mc.host_gender)
    || ' · ' || private.notification_ntrp_label(mc.ntrp_min, mc.ntrp_max),
  mc.host_id, mc.id, null, now() - interval '35 minutes'
from public.match_cards mc
where mc.origin = 'HOST'
  and mc.match_state = 'RECRUITING'
  and mc.host_id::text like '5eed0000-%'
  and mc.starts_at > now() + interval '1 day'
  and mc.recruit_closes_at > now()
order by mc.starts_at, mc.id
limit 1
on conflict (id) do update
set body = excluded.body,
  actor_id = excluded.actor_id,
  match_id = excluded.match_id,
  read_at = excluded.read_at,
  created_at = excluded.created_at;

-- 신청 받음 알림은 위에서 넣었으므로, 신청을 호스트(시험 계정)가 넣은 것으로 보이게 해 트리거가 다시 만들지 않게 합니다.
select set_config('request.jwt.claim.sub', 'a11ce000-0000-4000-8000-000000000102', true);

insert into public.match_participants (
  match_id, user_id, status, source, status_changed_at, created_at
)
values
  ('a11ce000-0102-4000-8000-000000000001', 'a11ce000-0000-4000-8000-000000000102',
    'CONFIRMED', 'HOST', now() - interval '1 day', now() - interval '1 day'),
  ('a11ce000-0102-4000-8000-000000000001', '5eed0000-0000-4000-8000-000000000002',
    'PENDING', 'APPLICATION', now() - interval '20 minutes', now() - interval '20 minutes'),
  ('a11ce000-0102-4000-8000-000000000002', '5eed0000-0000-4000-8000-000000000007',
    'CONFIRMED', 'HOST', now() - interval '2 days', now() - interval '2 days'),
  ('a11ce000-0102-4000-8000-000000000002', 'a11ce000-0000-4000-8000-000000000102',
    'CONFIRMED', 'PROPOSAL', now() - interval '2 days', now() - interval '2 days')
on conflict (match_id, user_id) do update
set status = excluded.status,
  status_changed_at = excluded.status_changed_at;

commit;
