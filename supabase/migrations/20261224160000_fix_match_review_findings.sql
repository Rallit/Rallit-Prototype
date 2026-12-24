-- 12-24 변경(20261224110000~20261224150000)을 검토하며 찾은 것을 고칩니다. 칼럼은 바꾸지 않습니다.
--
-- 1. 게임 기록: 기권이 있어도 이긴 쪽과 진 쪽에 한 명 이상 있어야 합니다. 복식에서 기권한 사람만 저장하면
--    나머지 참가자가 게임 기록에 이름이 없어 모두 노쇼(-3P)가 되기 때문입니다.
-- 2. 내 매치로 보낸 제안의 응답 기한을 최종 마감(시작 1시간 전)까지로 늘립니다. 모집이 1차 마감(시작 24시간 전)에
--    끊기지 않는데 제안만 그때 만료되고 있었습니다.
-- 3. match_cards의 모집 마감: 1차 마감이 지났는데 정원이 안 찼으면 최종 마감을 돌려줍니다. 정리 작업(5분마다)이
--    마감을 늦추기 전까지 홈 목록에서 빠지고 "모집 마감"으로 보이지 않게 합니다.
-- 4. 매치 확정 알림: 확정이 풀렸다가 다시 정원이 차면 참가자 전원에게 다시 알립니다.
-- 5. 지금 인원으로 진행: 남녀 모집 인원을 지우지 않고 확정된 게스트의 남녀 수로 바꿉니다. 그 뒤 자리가 나도
--    성별 조건이 남습니다.
-- 6. 선호 정보 저장: 활동 지역, 시간대, 경기 방식을 고른 순서대로 저장합니다. 겹치는 값을 빼면서 순서가 바뀌고
--    있었습니다.

-- ===========================================================================
-- 1. 게임 기록: 양쪽에 한 명 이상
-- ===========================================================================

alter table public.match_games drop constraint match_games_sides_check;
alter table public.match_games add constraint match_games_sides_check check (
  cardinality(winner_ids) between 1 and 2
  and cardinality(loser_ids) between 1 and 2
  and not (winner_ids && loser_ids)
  and forfeit_ids <@ loser_ids
);

-- 게임의 양쪽 플레이어, 기권한 플레이어, 스코어를 검사합니다. 기권이 있으면 스코어 크기는 보지 않습니다.
create or replace function private.check_game_entry(
  p_match public.matches,
  p_winner_ids uuid[],
  p_loser_ids uuid[],
  p_forfeit_ids uuid[],
  p_winner_score integer,
  p_loser_score integer
)
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_max integer := case when p_match.format = 'SINGLES' then 1 else 2 end;
  v_winners uuid[] := coalesce(p_winner_ids, '{}');
  v_losers uuid[] := coalesce(p_loser_ids, '{}');
  v_forfeits uuid[] := coalesce(p_forfeit_ids, '{}');
begin
  if cardinality(v_winners) = 0 or cardinality(v_losers) = 0 then
    raise exception '이긴 쪽과 진 쪽 플레이어를 한 명 이상 골라 주세요.' using errcode = 'RL006';
  end if;
  if cardinality(v_winners) > v_max or cardinality(v_losers) > v_max then
    if v_max = 1 then
      raise exception '단식은 한쪽에 한 명만 고를 수 있어요.' using errcode = 'RL006';
    end if;
    raise exception '한쪽에 두 명까지 고를 수 있어요.' using errcode = 'RL006';
  end if;
  if (select count(distinct x) from unnest(v_winners || v_losers) as t(x))
      <> cardinality(v_winners) + cardinality(v_losers)
    or array_position(v_winners || v_losers, null) is not null then
    raise exception '같은 플레이어를 두 번 고를 수 없어요.' using errcode = 'RL006';
  end if;
  if not (v_forfeits <@ v_losers)
    or array_position(v_forfeits, null) is not null
    or (select count(distinct x) from unnest(v_forfeits) as t(x)) <> cardinality(v_forfeits) then
    raise exception '기권한 플레이어는 진 쪽에 있어야 해요.' using errcode = 'RL006';
  end if;
  if exists (
    select 1 from unnest(v_winners || v_losers) as t(x)
    where not exists (
      select 1 from public.match_participants mp
      where mp.match_id = p_match.id and mp.user_id = t.x and mp.status = 'CONFIRMED'
    )
  ) then
    raise exception '이 경기 참가자만 고를 수 있어요.' using errcode = 'RL006';
  end if;
  if (p_winner_score is not null and (p_winner_score < 0 or p_winner_score > 99))
    or (p_loser_score is not null and (p_loser_score < 0 or p_loser_score > 99)) then
    raise exception '스코어는 0~99 사이 숫자로 입력해 주세요.' using errcode = 'RL006';
  end if;
  if cardinality(v_forfeits) = 0
    and p_winner_score is not null and p_loser_score is not null
    and p_winner_score <= p_loser_score then
    raise exception '이긴 쪽 스코어가 진 쪽보다 커야 해요.' using errcode = 'RL006';
  end if;
end;
$$;

-- ===========================================================================
-- 2. 경기 제안 보내기: 응답 기한
-- ===========================================================================

create or replace function public.send_match_proposal(
  p_receiver_id uuid,
  p_match_id uuid default null,
  p_starts_at timestamptz default null,
  p_ends_at timestamptz default null,
  p_court_id uuid default null,
  p_court_note text default null,
  p_format text default null,
  p_fee_per_person integer default null,
  p_is_ranking boolean default false,
  p_message text default null
)
returns public.match_proposals
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_sender public.player_profiles;
  v_receiver public.player_profiles;
  v_card public.match_cards;
  v_row public.match_proposals;
  v_mode text;
  v_type text;
  v_format text;
  v_starts timestamptz;
  v_ends timestamptz;
  v_court uuid;
  v_note text;
  v_fee integer;
  v_ntrp_min numeric;
  v_ntrp_max numeric;
  v_respond_by timestamptz;
begin
  perform private.settle_due_items();

  select * into v_sender from public.player_profiles where user_id = v_uid;
  if v_sender.user_id is null or not v_sender.onboarding_completed then
    raise exception '온보딩을 마친 뒤에 경기를 제안할 수 있어요.' using errcode = 'RL005';
  end if;
  if p_receiver_id is null or p_receiver_id = v_uid then
    raise exception '제안할 플레이어를 다시 골라 주세요.' using errcode = 'RL006';
  end if;

  select * into v_receiver from public.player_profiles where user_id = p_receiver_id;
  if v_receiver.user_id is null
    or not v_receiver.onboarding_completed
    or not v_receiver.accepts_proposals then
    raise exception '이 플레이어는 지금 경기 제안을 받지 않아요.' using errcode = 'RL005';
  end if;

  if exists (
    select 1 from public.match_proposals mp
    where mp.sender_id = v_uid and mp.receiver_id = p_receiver_id and mp.status = 'PENDING'
  ) then
    raise exception '이미 응답을 기다리는 제안이 있어요.' using errcode = 'RL007';
  end if;

  if char_length(p_message) > 50 then
    raise exception '한 줄 메시지는 50자까지 쓸 수 있어요.' using errcode = 'RL006';
  end if;

  if p_match_id is not null then
    select * into v_card from public.match_cards mc where mc.id = p_match_id;
    if v_card.id is null or v_card.host_id <> v_uid then
      raise exception '내가 연 매치만 고를 수 있어요.' using errcode = 'RL005';
    end if;
    if v_card.match_state <> 'RECRUITING' or v_card.recruit_closes_at <= now() then
      raise exception '모집 중인 매치만 고를 수 있어요.' using errcode = 'RL004';
    end if;
    if v_card.active_count >= v_card.capacity then
      raise exception '이미 정원이 찬 매치예요.' using errcode = 'RL002';
    end if;
    if exists (
      select 1 from public.match_participants mp
      where mp.match_id = p_match_id
        and mp.user_id = p_receiver_id
        and mp.status in ('PAYMENT_PENDING', 'CONFIRMED')
    ) then
      raise exception '이미 이 매치에 참가한 플레이어예요.' using errcode = 'RL007';
    end if;
    v_mode := 'EXISTING_MATCH';
    v_type := v_card.match_type;
    v_format := v_card.format;
    v_starts := v_card.starts_at;
    v_ends := v_card.ends_at;
    v_court := v_card.court_id;
    v_note := v_card.court_note;
    v_fee := v_card.fee_per_person;
    v_ntrp_min := v_card.ntrp_min;
    v_ntrp_max := v_card.ntrp_max;
  else
    if p_starts_at is null or p_ends_at is null or p_court_id is null
      or p_format is null or p_fee_per_person is null then
      raise exception '일시, 코트, 경기 방식, 참가비를 모두 채워 주세요.' using errcode = 'RL006';
    end if;
    if p_format not in ('SINGLES', 'RALLY', 'DOUBLES', 'MIXED_DOUBLES') then
      raise exception '경기 방식을 다시 골라 주세요.' using errcode = 'RL006';
    end if;
    if coalesce(p_is_ranking, false) and p_format = 'RALLY' then
      raise exception '랠리는 랭킹 매치로 제안할 수 없어요.' using errcode = 'RL006';
    end if;
    if p_ends_at <= p_starts_at or p_ends_at - p_starts_at > interval '6 hours' then
      raise exception '끝나는 시각을 확인해 주세요.' using errcode = 'RL006';
    end if;
    if p_starts_at > now() + interval '60 days' then
      raise exception '60일 안의 경기만 제안할 수 있어요.' using errcode = 'RL006';
    end if;
    if p_fee_per_person not between 0 and 100000 then
      raise exception '참가비는 0원에서 100,000원 사이로 적어 주세요.' using errcode = 'RL006';
    end if;
    if not exists (select 1 from public.courts c where c.id = p_court_id) then
      raise exception '코트를 다시 골라 주세요.' using errcode = 'RL006';
    end if;
    v_mode := 'NEW_MATCH';
    v_type := case
      when p_format = 'RALLY' then 'RALLY'
      when coalesce(p_is_ranking, false) then 'RANKING'
      else 'GENERAL'
    end;
    v_format := p_format;
    v_starts := p_starts_at;
    v_ends := p_ends_at;
    v_court := p_court_id;
    v_note := nullif(btrim(p_court_note), '');
    v_fee := p_fee_per_person;
    v_ntrp_min := least(v_sender.ntrp_value, v_receiver.ntrp_value);
    v_ntrp_max := greatest(v_sender.ntrp_value, v_receiver.ntrp_value);
  end if;

  -- 모집은 1차 마감(시작 24시간 전)에 끊기지 않고 최종 마감(시작 1시간 전)까지 이어지므로 최종 마감만 봅니다.
  v_respond_by := least(now() + interval '24 hours', v_starts - interval '1 hour');
  if v_respond_by <= now() then
    raise exception '경기 시작 1시간 전까지만 제안할 수 있어요.' using errcode = 'RL003';
  end if;

  begin
    insert into public.match_proposals (
      sender_id, receiver_id, mode, match_id, match_type, format, starts_at, ends_at,
      court_id, court_note, fee_per_person, ntrp_min, ntrp_max, message, respond_by
    )
    values (
      v_uid, p_receiver_id, v_mode, p_match_id, v_type, v_format, v_starts, v_ends,
      v_court, v_note, v_fee, v_ntrp_min, v_ntrp_max, nullif(btrim(p_message), ''), v_respond_by
    )
    returning * into v_row;
  exception when unique_violation then
    raise exception '이미 응답을 기다리는 제안이 있어요.' using errcode = 'RL007';
  end;
  return v_row;
end;
$$;

-- ===========================================================================
-- 3. 매치 카드의 모집 마감
-- ===========================================================================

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
  case
    when m.recruit_closes_at <= now()
      and coalesce(p.confirmed_count, 0) < m.capacity
      then greatest(m.recruit_closes_at, m.starts_at - interval '1 hour')
    else coalesce(m.recruit_closes_at, m.starts_at)
  end as recruit_closes_at,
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

-- ===========================================================================
-- 4. 매치 확정 알림
-- ===========================================================================

-- 확정 인원이 정원만큼 찼으면 확정 참가자 모두에게 알립니다(시작 전 매치만).
-- 정원이 새로 찰 때(참가 확정, 정원 줄이기)만 불리므로, 확정이 풀렸다가 다시 차면 다시 알립니다.
create or replace function private.notify_match_confirmed(p_match_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches;
  v_confirmed integer;
  r record;
begin
  select * into v_match from public.matches m where m.id = p_match_id;
  if v_match.id is null or v_match.status <> 'OPEN' or v_match.starts_at <= now() then
    return;
  end if;

  select count(*)::integer into v_confirmed
  from public.match_participants mp
  where mp.match_id = p_match_id and mp.status = 'CONFIRMED';
  if v_confirmed < v_match.capacity then
    return;
  end if;

  for r in
    select mp.user_id
    from public.match_participants mp
    where mp.match_id = p_match_id
      and mp.status = 'CONFIRMED'
      and mp.user_id::text not like '5eed0000-%'
      -- 한 요청에서 여러 명이 함께 확정돼도 한 번만 알립니다.
      and not exists (
        select 1 from public.notifications n
        where n.user_id = mp.user_id
          and n.match_id = p_match_id
          and n.type = 'MATCH_CONFIRMED'
          and n.created_at = now()
      )
  loop
    perform private.notify(
      r.user_id,
      case when r.user_id = v_match.host_id then 'HOSTING' else 'PARTICIPATION' end,
      'MATCH_CONFIRMED',
      '매치가 확정됐어요',
      private.notification_match_summary(p_match_id),
      null,
      p_match_id
    );
  end loop;
end;
$$;

-- ===========================================================================
-- 5. 지금 인원으로 진행
-- ===========================================================================

-- 지금 확정된 인원으로 정원을 줄여 매치를 확정하고, 남은 신청은 만료로 바꿉니다.
-- 매치 상태(모집중/매치 확정)는 match_cards가 확정 인원과 정원으로 계산하므로, 정원을 줄이는 것이 곧 확정입니다.
-- 확정 알림은 알림 트리거(정원이 줄 때)가 보냅니다. 부르는 쪽이 매치 행을 먼저 잠급니다.
create or replace function private.proceed_with_confirmed(p_match_id uuid)
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_confirmed integer;
  v_male integer;
  v_female integer;
begin
  select
    count(*)::integer,
    (count(*) filter (where mp.user_id <> m.host_id and pp.gender = 'MALE'))::integer,
    (count(*) filter (where mp.user_id <> m.host_id and pp.gender = 'FEMALE'))::integer
  into v_confirmed, v_male, v_female
  from public.match_participants mp
  join public.matches m on m.id = mp.match_id
  join public.player_profiles pp on pp.user_id = mp.user_id
  where mp.match_id = p_match_id and mp.status = 'CONFIRMED';

  update public.matches
  set capacity = v_confirmed,
      recruit_male = case
        when recruit_male is not null or recruit_female is not null then v_male
      end,
      recruit_female = case
        when recruit_male is not null or recruit_female is not null then v_female
      end,
      underfilled_at = null,
      underfilled_extended_at = null,
      underfilled_reminded_at = null
  where id = p_match_id;

  update public.match_participants
  set status = 'EXPIRED', status_changed_at = now()
  where match_id = p_match_id and status in ('PENDING', 'PAYMENT_PENDING');
end;
$$;

-- ===========================================================================
-- 6. 선호 정보 저장: 고른 순서 유지
-- ===========================================================================

-- 20261221100000_add_full_app_foundation.sql의 함수와 같고, 겹치는 값을 뺄 때 처음 나온 순서를 지킵니다.
create or replace function public.save_player_preferences(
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
          select x from unnest(coalesce(p_activity_districts, '{}')) with ordinality as t(x, n)
          group by x order by min(n)
        ),
        preferred_time_slots = array(
          select x from unnest(coalesce(p_preferred_time_slots, '{}')) with ordinality as t(x, n)
          group by x order by min(n)
        ),
        preferred_formats = array(
          select x from unnest(coalesce(p_preferred_formats, '{}')) with ordinality as t(x, n)
          group by x order by min(n)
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
