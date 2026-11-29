-- 플레이어 탭(소셜, 경기 제안, 매치 현황, 랭킹, 경기 결과)이 쓰는 테이블입니다.
-- 화면에는 조회(select) 권한만 줍니다. 쓰기는 모두 다음 migration의 DB 함수(RPC)가 하고,
-- 함수 안에서 로그인한 사용자(auth.uid())와 상태를 검사합니다.
-- 시각은 모두 timestamptz로 저장하고, 주·달 경계는 서울 시간(Asia/Seoul)으로 계산합니다.

-- 화면에서 부를 수 없는 내부 함수(지연 처리, 포인트 계산, 체험용 데이터)를 두는 곳입니다.
-- Supabase API는 public 스키마만 열어 두므로 이 스키마의 함수는 화면에서 부를 수 없습니다.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
comment on schema private is '플레이어 탭의 내부 함수. 화면(API)에서 직접 부르지 않습니다.';

-- ---------------------------------------------------------------------------
-- 플레이어 공개 프로필
-- profiles에는 성별·연령대 같은 개인정보가 있어 본인만 볼 수 있습니다.
-- 다른 사용자에게 보여도 되는 정보만 이 테이블에 둡니다.
-- 닉네임, NTRP, 테니스 시작 연월, 온보딩 완료 여부는 profiles가 바뀔 때 트리거가 복사합니다.
-- ---------------------------------------------------------------------------
create table public.player_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  nickname text not null,
  ntrp text check (ntrp in ('1.0', '1.5', '2.0', '2.5', '3.0', '3.5', '4.0+')),
  -- 실력 비교용 숫자. '4.0+'는 4.0으로 봅니다.
  ntrp_value numeric(2, 1) generated always as (
    case when ntrp is null then null else replace(ntrp, '+', '')::numeric(2, 1) end
  ) stored,
  tennis_started_on date,
  onboarding_completed boolean not null default false,
  -- 프로필 완성 화면에서 받는 값입니다. 활동 지역은 서울 자치구 1~3개입니다.
  activity_districts text[] not null default '{}' check (
    cardinality(activity_districts) <= 3
    and activity_districts <@ array[
      '강남구', '강동구', '강북구', '강서구', '관악구', '광진구', '구로구', '금천구',
      '노원구', '도봉구', '동대문구', '동작구', '마포구', '서대문구', '서초구', '성동구',
      '성북구', '송파구', '양천구', '영등포구', '용산구', '은평구', '종로구', '중구', '중랑구'
    ]::text[]
  ),
  preferred_time_slots text[] not null default '{}' check (
    preferred_time_slots <@ array[
      'WEEKDAY_DAY', 'WEEKDAY_EVENING', 'WEEKEND_MORNING', 'WEEKEND_AFTERNOON'
    ]::text[]
  ),
  preferred_formats text[] not null default '{}' check (
    preferred_formats <@ array['SINGLES', 'RALLY', 'DOUBLES', 'MIXED_DOUBLES']::text[]
  ),
  -- 경기 제안 받기. 기본은 꺼짐이고, 켠 사람만 추천 목록에 나오고 제안을 받습니다.
  accepts_proposals boolean not null default false,
  -- 프로필 완성 화면을 한 번 저장한 시각. null이면 소셜 첫 화면에 배너를 보여 줍니다.
  profile_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.player_profiles is '플레이어 공개 프로필. 다른 사용자에게 보여도 되는 정보만 둡니다(성별·연령대·이메일 없음). 로그인한 사용자 누구나 조회합니다.';

-- profiles가 생기거나 바뀌면 공개 프로필에 필요한 열만 복사합니다.
-- 화면에서 부르지 않도록 private 스키마에 두고, 실행 권한을 주지 않습니다.
create function private.sync_player_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.player_profiles (
    user_id, nickname, ntrp, tennis_started_on, onboarding_completed
  )
  values (
    new.id, new.nickname, new.ntrp, new.tennis_started_on, new.onboarding_completed
  )
  on conflict (user_id) do update
    set nickname = excluded.nickname,
        ntrp = excluded.ntrp,
        tennis_started_on = excluded.tennis_started_on,
        onboarding_completed = excluded.onboarding_completed,
        updated_at = now();
  return new;
end;
$$;

revoke execute on function private.sync_player_profile() from public, anon, authenticated;

create trigger on_profile_saved
  after insert or update of nickname, ntrp, tennis_started_on, onboarding_completed
  on public.profiles
  for each row execute function private.sync_player_profile();

-- 이미 가입한 사용자의 공개 프로필을 만듭니다.
insert into public.player_profiles (
  user_id, nickname, ntrp, tennis_started_on, onboarding_completed
)
select id, nickname, ntrp, tennis_started_on, onboarding_completed
from public.profiles
on conflict (user_id) do nothing;

-- ---------------------------------------------------------------------------
-- 코트: 경기 제안 시트의 코트 선택지입니다. 서울의 공공 테니스장 이름입니다.
-- ---------------------------------------------------------------------------
create table public.courts (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  district text not null check (
    district = any (array[
      '강남구', '강동구', '강북구', '강서구', '관악구', '광진구', '구로구', '금천구',
      '노원구', '도봉구', '동대문구', '동작구', '마포구', '서대문구', '서초구', '성동구',
      '성북구', '송파구', '양천구', '영등포구', '용산구', '은평구', '종로구', '중구', '중랑구'
    ]::text[])
  ),
  created_at timestamptz not null default now()
);

comment on table public.courts is '코트 목록(서울 공공 테니스장). 경기 제안과 매치가 고르는 선택지입니다.';

insert into public.courts (id, name, district) values
  ('c0000000-0000-4000-8000-000000000001', '반포종합운동장 테니스장', '서초구'),
  ('c0000000-0000-4000-8000-000000000002', '장충 테니스장', '중구'),
  ('c0000000-0000-4000-8000-000000000003', '망원한강공원 테니스장', '마포구'),
  ('c0000000-0000-4000-8000-000000000004', '난지 테니스장', '마포구'),
  ('c0000000-0000-4000-8000-000000000005', '양재 시민의숲 테니스장', '서초구'),
  ('c0000000-0000-4000-8000-000000000006', '올림픽공원 테니스장', '송파구'),
  ('c0000000-0000-4000-8000-000000000007', '목동 테니스장', '양천구'),
  ('c0000000-0000-4000-8000-000000000008', '효창공원 테니스장', '용산구'),
  ('c0000000-0000-4000-8000-000000000009', '잠원한강공원 테니스장', '서초구'),
  ('c0000000-0000-4000-8000-000000000010', '뚝섬한강공원 테니스장', '광진구'),
  ('c0000000-0000-4000-8000-000000000011', '여의도한강공원 테니스장', '영등포구'),
  ('c0000000-0000-4000-8000-000000000012', '서울숲 테니스장', '성동구'),
  ('c0000000-0000-4000-8000-000000000013', '안산 테니스장', '서대문구'),
  ('c0000000-0000-4000-8000-000000000014', '보라매공원 테니스장', '동작구')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 매치
-- 매치 유형: 일반(GENERAL), 랭킹(RANKING), 랠리(RALLY). 랠리 유형은 경기 방식도 랠리입니다.
-- 경기 방식: 단식(SINGLES), 랠리(RALLY), 복식(DOUBLES), 혼합복식(MIXED_DOUBLES)
-- 모집중·매치 확정 같은 화면 상태는 참가 인원과 시각으로 계산합니다(match_cards 뷰).
-- ---------------------------------------------------------------------------
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.player_profiles (user_id) on delete cascade,
  match_type text not null check (match_type in ('GENERAL', 'RANKING', 'RALLY')),
  format text not null check (format in ('SINGLES', 'RALLY', 'DOUBLES', 'MIXED_DOUBLES')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  court_id uuid not null references public.courts (id),
  -- 예: '3번 코트'
  court_note text check (char_length(court_note) <= 20),
  fee_per_person integer not null default 0 check (fee_per_person between 0 and 100000),
  -- 호스트를 포함한 정원. 단식·랠리 2명, 복식 4명입니다.
  capacity integer not null check (capacity between 2 and 8),
  ntrp_min numeric(2, 1),
  ntrp_max numeric(2, 1),
  status text not null default 'OPEN' check (status in ('OPEN', 'CANCELED')),
  -- 호스트가 직접 연 매치(HOST)인지, '새로 입력' 제안을 수락해서 생긴 매치(PROPOSAL)인지
  origin text not null default 'HOST' check (origin in ('HOST', 'PROPOSAL')),
  -- 랭킹이 아닌 매치가 끝난 뒤 참여 기록을 남긴 시각(지연 처리)
  participation_recorded_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check ((match_type = 'RALLY') = (format = 'RALLY')),
  check (ntrp_min is null or ntrp_max is null or ntrp_min <= ntrp_max)
);

create index matches_starts_at_idx on public.matches (starts_at);
create index matches_host_id_idx on public.matches (host_id);
create index matches_court_id_idx on public.matches (court_id);

comment on table public.matches is '매치. 호스트가 열거나 경기 제안을 수락하면 생깁니다. 로그인한 사용자 누구나 조회합니다.';

-- ---------------------------------------------------------------------------
-- 매치 참가
-- 상태: 수락 대기(PENDING), 입금 대기(PAYMENT_PENDING), 확정(CONFIRMED),
--       거절됨(REJECTED), 취소함(CANCELED), 만료(EXPIRED)
-- 들어온 경로: 호스트 본인(HOST), 신청(APPLICATION), 경기 제안(PROPOSAL)
-- ---------------------------------------------------------------------------
create table public.match_participants (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  user_id uuid not null references public.player_profiles (user_id) on delete cascade,
  status text not null check (
    status in ('PENDING', 'PAYMENT_PENDING', 'CONFIRMED', 'REJECTED', 'CANCELED', 'EXPIRED')
  ),
  source text not null check (source in ('HOST', 'APPLICATION', 'PROPOSAL')),
  payment_due_at timestamptz,
  paid_at timestamptz,
  -- 끝난 신청(거절됨·취소함·만료)은 이 시각부터 7일 동안만 목록에 보여 줍니다.
  status_changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (match_id, user_id),
  check (status <> 'PAYMENT_PENDING' or payment_due_at is not null)
);

create index match_participants_user_id_idx on public.match_participants (user_id, status);

comment on table public.match_participants is '매치 참가와 신청 상태. 본인 행, 확정·입금 대기 행(참가 인원), 내가 연 매치의 행만 보입니다.';

-- ---------------------------------------------------------------------------
-- 경기 제안
-- '내가 연 매치에서 고르기'(EXISTING_MATCH)는 match_id가 처음부터 있고,
-- '새로 입력'(NEW_MATCH)은 받는 사람이 수락할 때 매치를 만들고 match_id를 채웁니다.
-- 경기 정보는 두 경우 모두 제안 행에 복사해 두어 화면이 한 가지 방식으로 읽습니다.
-- 상태: 응답 대기(PENDING), 수락(ACCEPTED), 거절(REJECTED), 기한 만료(EXPIRED), 취소(CANCELED)
-- ---------------------------------------------------------------------------
create table public.match_proposals (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.player_profiles (user_id) on delete cascade,
  receiver_id uuid not null references public.player_profiles (user_id) on delete cascade,
  mode text not null check (mode in ('EXISTING_MATCH', 'NEW_MATCH')),
  match_id uuid references public.matches (id) on delete set null,
  match_type text not null check (match_type in ('GENERAL', 'RANKING', 'RALLY')),
  format text not null check (format in ('SINGLES', 'RALLY', 'DOUBLES', 'MIXED_DOUBLES')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  court_id uuid not null references public.courts (id),
  court_note text check (char_length(court_note) <= 20),
  fee_per_person integer not null default 0 check (fee_per_person between 0 and 100000),
  ntrp_min numeric(2, 1),
  ntrp_max numeric(2, 1),
  message text check (char_length(message) <= 50),
  status text not null default 'PENDING' check (
    status in ('PENDING', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CANCELED')
  ),
  -- 응답 기한: 제안 후 24시간과 경기 시작 1시간 전 중 이른 시각
  respond_by timestamptz not null,
  responded_at timestamptz,
  -- 거절·만료된 제안을 X로 지운 시각. 지워도 상대에게 알리지 않습니다.
  sender_hidden_at timestamptz,
  receiver_hidden_at timestamptz,
  created_at timestamptz not null default now(),
  check (sender_id <> receiver_id),
  check (ends_at > starts_at),
  check ((match_type = 'RALLY') = (format = 'RALLY'))
);

-- 같은 보낸 사람이 같은 받는 사람에게 둘 수 있는 응답 대기 제안은 하나입니다.
create unique index match_proposals_one_pending_idx
  on public.match_proposals (sender_id, receiver_id)
  where status = 'PENDING';
create index match_proposals_receiver_id_idx on public.match_proposals (receiver_id, status);
create index match_proposals_match_id_idx on public.match_proposals (match_id);
create index match_proposals_court_id_idx on public.match_proposals (court_id);

comment on table public.match_proposals is '플레이어끼리 보내는 경기 제안. 보낸 사람과 받는 사람만 조회합니다.';

-- ---------------------------------------------------------------------------
-- 경기 결과 (랭킹 매치만)
-- A팀은 결과를 입력한 사람의 팀, B팀은 상대 팀입니다. 세트별 게임 수를 배열로 둡니다.
-- 상태: 확인 대기(PENDING_CONFIRMATION), 확정(CONFIRMED), 수정 요청 중(DISPUTED),
--       운영진 확인(ADMIN_REVIEW), 무효(VOIDED, 운영진 처리용으로 남겨 둠)
-- 확인 기한(48시간)이 지난 확인 대기 결과는 결과나 랭킹을 읽을 때 확정으로 바꿉니다.
-- ---------------------------------------------------------------------------
create table public.match_results (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null unique references public.matches (id) on delete cascade,
  submitted_by uuid not null references public.player_profiles (user_id) on delete cascade,
  team_a uuid[] not null,
  team_b uuid[] not null,
  team_a_games integer[] not null,
  team_b_games integer[] not null,
  winner_team text not null check (winner_team in ('A', 'B')),
  -- 기권하거나 중단된 경기
  is_retired boolean not null default false,
  status text not null default 'PENDING_CONFIRMATION' check (
    status in ('PENDING_CONFIRMATION', 'CONFIRMED', 'DISPUTED', 'ADMIN_REVIEW', 'VOIDED')
  ),
  submitted_at timestamptz not null default now(),
  confirm_by timestamptz not null,
  confirmed_at timestamptz,
  confirmed_by uuid references public.player_profiles (user_id) on delete set null,
  auto_confirmed boolean not null default false,
  check (cardinality(team_a) between 1 and 2 and cardinality(team_b) = cardinality(team_a)),
  check (submitted_by = any (team_a)),
  check (
    cardinality(team_a_games) between 1 and 5
    and cardinality(team_b_games) = cardinality(team_a_games)
  )
);

create index match_results_status_idx on public.match_results (status, confirm_by);
create index match_results_submitted_by_idx on public.match_results (submitted_by);
create index match_results_confirmed_by_idx on public.match_results (confirmed_by);

comment on table public.match_results is '랭킹 매치 결과. 경기 참가자는 모든 상태를, 다른 사용자는 확정된 결과만 조회합니다.';

-- ---------------------------------------------------------------------------
-- 이의 제기와 결과 수정 요청 (결과 하나에 하나)
-- 사유: 스코어가 달라요(SCORE_MISMATCH), 승패가 반대예요(WINNER_REVERSED),
--       경기를 하지 않았어요(NOT_PLAYED), 기타(OTHER)
-- 스코어·승패는 고친 스코어로 입력한 사람에게 수정 요청을 보냅니다(AWAITING_SUBMITTER).
-- 입력한 사람이 동의하면 바로 반영(ACCEPTED), 동의하지 않거나 48시간 안에 응답하지 않으면
-- 운영진 확인(ADMIN_REVIEW). 경기 안 함과 기타는 바로 운영진 확인입니다.
-- 제안 값(proposed_*)도 결과와 같은 방향(A팀 = 입력한 사람의 팀)으로 저장합니다.
-- ---------------------------------------------------------------------------
create table public.match_result_disputes (
  id uuid primary key default gen_random_uuid(),
  result_id uuid not null unique references public.match_results (id) on delete cascade,
  raised_by uuid not null references public.player_profiles (user_id) on delete cascade,
  -- 응답할 사람(결과를 입력한 사람)
  respondent_id uuid not null references public.player_profiles (user_id) on delete cascade,
  reason text not null check (
    reason in ('SCORE_MISMATCH', 'WINNER_REVERSED', 'NOT_PLAYED', 'OTHER')
  ),
  -- 경기를 하지 않았어요: 상대가 안 왔어요(OPPONENT_NO_SHOW), 경기가 취소됐어요(MATCH_CANCELED)
  not_played_reason text check (not_played_reason in ('OPPONENT_NO_SHOW', 'MATCH_CANCELED')),
  detail text check (char_length(detail) <= 200),
  proposed_team_a_games integer[],
  proposed_team_b_games integer[],
  proposed_winner_team text check (proposed_winner_team in ('A', 'B')),
  status text not null check (
    status in ('AWAITING_SUBMITTER', 'ACCEPTED', 'ADMIN_REVIEW', 'RESOLVED')
  ),
  respond_by timestamptz,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  check ((reason = 'NOT_PLAYED') = (not_played_reason is not null)),
  check (
    reason in ('SCORE_MISMATCH', 'WINNER_REVERSED')
    or (detail is not null and char_length(btrim(detail)) > 0)
  ),
  check (
    reason not in ('SCORE_MISMATCH', 'WINNER_REVERSED')
    or (
      proposed_team_a_games is not null
      and proposed_team_b_games is not null
      and proposed_winner_team is not null
    )
  )
);

create index match_result_disputes_raised_by_idx on public.match_result_disputes (raised_by);
create index match_result_disputes_respondent_id_idx
  on public.match_result_disputes (respondent_id, status);

comment on table public.match_result_disputes is '경기 결과 이의 제기와 수정 요청. 이의를 제기한 사람과 결과를 입력한 사람만 조회합니다.';

-- ---------------------------------------------------------------------------
-- 랭킹 포인트 내역 (경기 하나, 사람 하나에 한 줄)
-- 랭킹 매치는 결과가 확정될 때 승패와 포인트를, 일반·랠리 매치는 끝난 뒤 참여 기록(0점)을 남깁니다.
-- 이번 주·이번 달 순위는 경기 날짜(played_at)로 기간을 잘라 합산합니다.
-- 이변 보너스 계산에 쓴 순위와 NTRP는 경기 날 기준 값을 그대로 저장합니다.
-- ---------------------------------------------------------------------------
create table public.ranking_points (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.player_profiles (user_id) on delete cascade,
  match_id uuid not null references public.matches (id) on delete cascade,
  result_id uuid references public.match_results (id) on delete cascade,
  played_at timestamptz not null,
  -- 시즌(달): 서울 기준 그 달 1일
  season_month date not null,
  outcome text not null check (
    outcome in ('WIN', 'LOSS', 'RETIRE_WIN', 'RETIRE_LOSS', 'NO_SHOW', 'PARTICIPATION')
  ),
  base_points integer not null default 0,
  upset_bonus integer not null default 0 check (upset_bonus between 0 and 3),
  points integer not null default 0,
  -- 같은 상대와 한 시즌 3경기를 넘어 포인트를 주지 않은 경기
  capped boolean not null default false,
  opponent_ids uuid[] not null default '{}',
  -- 이변 보너스 기준: 순위(RANK) 또는 NTRP(NTRP)
  bonus_basis text check (bonus_basis in ('RANK', 'NTRP')),
  my_rank_at_match numeric,
  opponent_rank_at_match numeric,
  my_ntrp_at_match numeric,
  opponent_ntrp_at_match numeric,
  recorded_at timestamptz not null default now(),
  unique (user_id, match_id)
);

create index ranking_points_played_at_idx on public.ranking_points (played_at);
create index ranking_points_user_season_idx on public.ranking_points (user_id, season_month);
create index ranking_points_match_id_idx on public.ranking_points (match_id);
create index ranking_points_result_id_idx on public.ranking_points (result_id);

comment on table public.ranking_points is '랭킹 포인트와 참여 기록. 순위·전적은 공개 정보라 로그인한 사용자 누구나 조회합니다.';

-- ---------------------------------------------------------------------------
-- 함께 친 사람 후기 (태그형). 이번 범위에서는 시드 데이터로 보여 주기만 합니다.
-- 태그: 시간 약속을 잘 지켜요(PUNCTUAL), 랠리를 길게 해줘요(LONG_RALLY),
--       매너가 좋아요(GOOD_MANNERS), 실력이 비슷해요(SIMILAR_LEVEL),
--       친절하게 알려줘요(KIND_TEACHER), 같이 치면 재밌어요(FUN_TO_PLAY)
-- ---------------------------------------------------------------------------
create table public.player_reviews (
  id uuid primary key default gen_random_uuid(),
  reviewee_id uuid not null references public.player_profiles (user_id) on delete cascade,
  reviewer_id uuid not null references public.player_profiles (user_id) on delete cascade,
  match_id uuid references public.matches (id) on delete set null,
  tags text[] not null check (
    cardinality(tags) between 1 and 3
    and tags <@ array[
      'PUNCTUAL', 'LONG_RALLY', 'GOOD_MANNERS', 'SIMILAR_LEVEL', 'KIND_TEACHER', 'FUN_TO_PLAY'
    ]::text[]
  ),
  created_at timestamptz not null default now(),
  check (reviewee_id <> reviewer_id)
);

create index player_reviews_reviewee_id_idx on public.player_reviews (reviewee_id);
create index player_reviews_reviewer_id_idx on public.player_reviews (reviewer_id);
create index player_reviews_match_id_idx on public.player_reviews (match_id);

comment on table public.player_reviews is '함께 친 사람 후기 태그. 공개 범위 설정 없이 로그인한 사용자 누구나 조회합니다.';

-- ---------------------------------------------------------------------------
-- 체험용 데이터를 만든 사용자. 같은 사람에게 두 번 만들지 않으려고 기록합니다.
-- ---------------------------------------------------------------------------
create table public.demo_activity_runs (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

comment on table public.demo_activity_runs is '체험용 활동 데이터를 만든 사용자. 본인 행만 조회합니다.';

-- ---------------------------------------------------------------------------
-- 행 단위 접근 권한(RLS)과 조회 권한
-- 모든 테이블은 로그인한 사용자(authenticated)만 조회합니다. insert·update 권한은 주지 않고,
-- 쓰기는 다음 migration의 security definer 함수가 상태를 검사한 뒤 합니다.
-- ---------------------------------------------------------------------------
alter table public.player_profiles enable row level security;
alter table public.courts enable row level security;
alter table public.matches enable row level security;
alter table public.match_participants enable row level security;
alter table public.match_proposals enable row level security;
alter table public.match_results enable row level security;
alter table public.match_result_disputes enable row level security;
alter table public.ranking_points enable row level security;
alter table public.player_reviews enable row level security;
alter table public.demo_activity_runs enable row level security;

create policy "로그인한 사용자 조회" on public.player_profiles
  for select to authenticated
  using (true);

create policy "로그인한 사용자 조회" on public.courts
  for select to authenticated
  using (true);

create policy "로그인한 사용자 조회" on public.matches
  for select to authenticated
  using (true);

-- 참가 인원(확정·입금 대기)은 누구나 셀 수 있게 보이고,
-- 수락 대기·거절·취소·만료는 본인과 그 매치의 호스트만 봅니다.
create policy "본인, 참가 인원, 호스트 조회" on public.match_participants
  for select to authenticated
  using (
    (select auth.uid()) = user_id
    or status in ('CONFIRMED', 'PAYMENT_PENDING')
    or exists (
      select 1
      from public.matches m
      where m.id = match_id
        and m.host_id = (select auth.uid())
    )
  );

create policy "보낸 사람과 받는 사람 조회" on public.match_proposals
  for select to authenticated
  using ((select auth.uid()) in (sender_id, receiver_id));

create policy "참가자 조회, 확정 결과는 누구나 조회" on public.match_results
  for select to authenticated
  using (
    status = 'CONFIRMED'
    or (select auth.uid()) = any (team_a)
    or (select auth.uid()) = any (team_b)
  );

create policy "이의 제기한 사람과 입력한 사람 조회" on public.match_result_disputes
  for select to authenticated
  using ((select auth.uid()) in (raised_by, respondent_id));

create policy "로그인한 사용자 조회" on public.ranking_points
  for select to authenticated
  using (true);

create policy "로그인한 사용자 조회" on public.player_reviews
  for select to authenticated
  using (true);

create policy "본인 조회" on public.demo_activity_runs
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- 프로젝트 기본값과 상관없이 권한을 같게 맞춥니다. 로그인하지 않은 사용자(anon)는 아무것도 못 하고,
-- 로그인한 사용자는 조회만 합니다.
revoke all on public.player_profiles, public.courts, public.matches, public.match_participants,
  public.match_proposals, public.match_results, public.match_result_disputes,
  public.ranking_points, public.player_reviews, public.demo_activity_runs
  from anon, authenticated;

grant select on public.player_profiles to authenticated;
grant select on public.courts to authenticated;
grant select on public.matches to authenticated;
grant select on public.match_participants to authenticated;
grant select on public.match_proposals to authenticated;
grant select on public.match_results to authenticated;
grant select on public.match_result_disputes to authenticated;
grant select on public.ranking_points to authenticated;
grant select on public.player_reviews to authenticated;
grant select on public.demo_activity_runs to authenticated;

-- ---------------------------------------------------------------------------
-- 매치 카드 뷰: 매치에 코트, 호스트 닉네임, 참가 인원, 화면 상태를 붙입니다.
-- security_invoker라서 보는 사람의 권한(RLS)으로 읽습니다. 확정·입금 대기 행은 누구나 볼 수
-- 있으므로 참가 인원 수는 모든 사용자에게 같게 나옵니다.
-- 화면 상태: 취소(CANCELED), 끝남(FINISHED), 시작했지만 정원 미달(CLOSED),
--            매치 확정(CONFIRMED, 확정 인원이 정원만큼), 모집중(RECRUITING)
-- ---------------------------------------------------------------------------
create view public.match_cards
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
  m.created_at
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

comment on view public.match_cards is '매치 카드: 코트, 호스트 닉네임, 참가 인원(확정, 확정+입금 대기), 화면 상태를 붙인 매치.';

revoke all on public.match_cards from anon, authenticated;
grant select on public.match_cards to authenticated;
