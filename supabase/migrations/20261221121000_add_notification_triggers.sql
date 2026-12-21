-- 앱 안 알림(HOME-05)을 만드는 트리거와 경기 전날 알림 작업입니다.
-- 알림은 private.notify(20261221100500)로만 만들고, 시드 플레이어(5eed0000-)에게는 만들지 않습니다.
-- 결제가 없으므로(호스트 수락 = 참가 확정) 결제·입금 알림은 만들지 않습니다.
--
-- | 언제                                   | 받는 사람          | 분류           | 종류                 |
-- | -------------------------------------- | ------------------ | -------------- | -------------------- |
-- | 공개 모집 매치에 신청함                | 호스트             | HOSTING        | APPLICATION_RECEIVED |
-- | 호스트가 신청을 수락함                 | 신청자             | PARTICIPATION  | APPLICATION_ACCEPTED |
-- | 확정 인원이 정원만큼 참(시작 전 매치). 정원을 줄여 찬 경우 포함 | 확정 참가자 모두 | 호스트는 HOSTING, 나머지는 PARTICIPATION | MATCH_CONFIRMED |
-- | 경기 제안을 받음                       | 받는 사람          | PARTICIPATION  | PROPOSAL_RECEIVED    |
-- | 매치가 취소됨                          | 호스트를 뺀 참가자 | PARTICIPATION  | MATCH_CANCELED       |
-- | 새 공개 모집 매치가 내 선호와 맞음     | 선호가 맞는 사용자 | RECOMMENDATION | MATCH_RECOMMENDED    |
-- | 경기 전날 9시 이후(pg_cron 매시간)     | 확정 참가자        | 호스트는 HOSTING, 나머지는 PARTICIPATION | MATCH_REMINDER |
--
-- 추천 알림은 시드 플레이어가 매시간 여는 매치에도 나가므로, 한 사람에게 6시간에 한 건까지만 보냅니다.
-- 경기 전날 알림 끄는 방법: select cron.unschedule('rallit-match-reminder');

-- ---------------------------------------------------------------------------
-- 1. 문구 도우미
-- ---------------------------------------------------------------------------

-- "12.23(토) 14:00" (서울 시각)
create function private.notification_time_label(p_at timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select to_char(p_at at time zone 'Asia/Seoul', 'FMMM.FMDD')
    || '('
    || ('{일,월,화,수,목,금,토}'::text[])[extract(dow from p_at at time zone 'Asia/Seoul')::integer + 1]
    || ') '
    || to_char(p_at at time zone 'Asia/Seoul', 'HH24:MI');
$$;

-- "12.23(토) 14:00 반포종합운동장 테니스장"
create function private.notification_match_summary(p_match_id uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select private.notification_time_label(m.starts_at) || ' ' || c.name
  from public.matches m
  join public.courts c on c.id = m.court_id
  where m.id = p_match_id;
$$;

-- "남자복식", "혼합복식", "단식"
create function private.notification_format_label(
  p_format text,
  p_same_gender_only boolean,
  p_host_gender text
)
returns text
language sql
stable
set search_path = ''
as $$
  select case
      when p_same_gender_only and p_format in ('SINGLES', 'DOUBLES') and p_host_gender = 'MALE' then '남자'
      when p_same_gender_only and p_format in ('SINGLES', 'DOUBLES') and p_host_gender = 'FEMALE' then '여자'
      else ''
    end
    || case p_format
      when 'SINGLES' then '단식'
      when 'RALLY' then '랠리'
      when 'DOUBLES' then '복식'
      else '혼합복식'
    end;
$$;

-- "NTRP 3.0 이상" (화면의 formatNtrpRange와 같은 규칙)
create function private.notification_ntrp_label(p_min numeric, p_max numeric)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_min is null and p_max is null then 'NTRP 무관'
    when p_min is null then 'NTRP ' || to_char(p_max, 'FM0.0') || ' 이하'
    when p_max is null then 'NTRP ' || to_char(p_min, 'FM0.0') || ' 이상'
    when p_min = p_max then 'NTRP ' || to_char(p_min, 'FM0.0')
    else 'NTRP ' || to_char(p_min, 'FM0.0') || '~' || to_char(p_max, 'FM0.0')
  end;
$$;

-- 같은 사람·매치·종류의 알림이 이미 있으면 다시 만들지 않습니다(정원 참, 취소, 전날 알림).
create function private.notify_once(
  p_user_id uuid,
  p_category text,
  p_type text,
  p_title text,
  p_body text,
  p_actor_id uuid,
  p_match_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user_id is null or p_user_id::text like '5eed0000-%' then
    return;
  end if;
  if exists (
    select 1
    from public.notifications n
    where n.user_id = p_user_id
      and n.match_id is not distinct from p_match_id
      and n.type = p_type
  ) then
    return;
  end if;
  perform private.notify(p_user_id, p_category, p_type, p_title, p_body, p_actor_id, p_match_id);
end;
$$;

-- 확정 인원이 정원만큼 찼으면 확정 참가자 모두에게 한 번 알립니다(시작 전 매치만).
create function private.notify_match_confirmed(p_match_id uuid)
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
  loop
    perform private.notify_once(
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

-- ---------------------------------------------------------------------------
-- 2. 참가 상태가 바뀔 때: 신청 받음, 신청 수락, 매치 확정
-- ---------------------------------------------------------------------------
create function private.notify_on_participant_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches;
  v_nickname text;
begin
  select * into v_match from public.matches m where m.id = new.match_id;
  if v_match.id is null then
    return null;
  end if;

  -- 새 신청(다시 신청 포함) → 호스트. 호스트가 거절을 되돌린 경우처럼 호스트 본인이 바꾼 것은 알리지 않습니다.
  if new.status = 'PENDING'
    and new.source = 'APPLICATION'
    and (tg_op = 'INSERT' or old.status is distinct from 'PENDING')
    and v_match.starts_at > now()
    and (select auth.uid()) is distinct from v_match.host_id
  then
    select pp.nickname into v_nickname
    from public.player_profiles pp
    where pp.user_id = new.user_id;
    perform private.notify(
      v_match.host_id,
      'HOSTING',
      'APPLICATION_RECEIVED',
      coalesce(v_nickname, '플레이어') || '님이 매치를 신청했어요',
      private.notification_match_summary(new.match_id),
      new.user_id,
      new.match_id
    );
  end if;

  -- 호스트가 신청을 수락함 → 신청자
  if tg_op = 'UPDATE'
    and old.status = 'PENDING'
    and new.status in ('CONFIRMED', 'PAYMENT_PENDING')
    and new.source = 'APPLICATION'
  then
    perform private.notify(
      new.user_id,
      'PARTICIPATION',
      'APPLICATION_ACCEPTED',
      '호스트가 신청을 수락했어요',
      private.notification_match_summary(new.match_id),
      v_match.host_id,
      new.match_id
    );
  end if;

  -- 확정 인원이 정원만큼 참 → 확정 참가자 모두(한 번만)
  if new.status = 'CONFIRMED'
    and (tg_op = 'INSERT' or old.status is distinct from 'CONFIRMED')
    and v_match.status = 'OPEN'
    and v_match.starts_at > now()
  then
    perform private.notify_match_confirmed(new.match_id);
  end if;

  return null;
end;
$$;

create trigger notify_on_participant_change
  after insert or update of status on public.match_participants
  for each row
  execute function private.notify_on_participant_change();

-- ---------------------------------------------------------------------------
-- 3. 경기 제안을 받을 때
-- ---------------------------------------------------------------------------
create function private.notify_on_proposal_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nickname text;
  v_court text;
begin
  if new.status <> 'PENDING' then
    return null;
  end if;

  select pp.nickname into v_nickname from public.player_profiles pp where pp.user_id = new.sender_id;
  select c.name into v_court from public.courts c where c.id = new.court_id;
  perform private.notify(
    new.receiver_id,
    'PARTICIPATION',
    'PROPOSAL_RECEIVED',
    '새로운 제안이 도착했어요',
    coalesce(v_nickname, '플레이어') || '님 · '
      || private.notification_time_label(new.starts_at) || ' ' || coalesce(v_court, ''),
    new.sender_id,
    new.match_id,
    new.id
  );
  return null;
end;
$$;

create trigger notify_on_proposal_insert
  after insert on public.match_proposals
  for each row
  execute function private.notify_on_proposal_insert();

-- ---------------------------------------------------------------------------
-- 4. 새 매치 추천: 공개 모집 매치가 열리면 선호(지역, 시간대, 경기 방식, NTRP, 동성)가 맞는
--    실제 사용자에게 알립니다. 한 사람에게 6시간에 한 건까지만 보냅니다.
-- ---------------------------------------------------------------------------
create function private.recommend_match(p_match_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_card public.match_cards;
  v_slot text;
  v_body text;
  v_sent integer := 0;
  r record;
begin
  select * into v_card from public.match_cards mc where mc.id = p_match_id;
  if v_card.id is null or v_card.origin <> 'HOST' or v_card.match_state <> 'RECRUITING'
    or v_card.recruit_closes_at <= now() then
    return 0;
  end if;

  -- 선호 시간대: 서울 기준 토·일은 주말, 12시 전은 오전
  v_slot := case
      when extract(isodow from v_card.starts_at at time zone 'Asia/Seoul') >= 6 then 'WEEKEND'
      else 'WEEKDAY'
    end
    || case
      when extract(hour from v_card.starts_at at time zone 'Asia/Seoul') < 12 then '_MORNING'
      else '_AFTERNOON'
    end;
  v_body := private.notification_time_label(v_card.starts_at) || ' ' || v_card.court_name
    || ' · ' || private.notification_format_label(v_card.format, v_card.same_gender_only, v_card.host_gender)
    || ' · ' || private.notification_ntrp_label(v_card.ntrp_min, v_card.ntrp_max);

  for r in
    select pp.user_id
    from public.player_profiles pp
    where pp.user_id <> v_card.host_id
      and pp.user_id::text not like '5eed0000-%'
      and pp.onboarding_completed
      and v_card.court_district = any (pp.activity_districts)
      and v_slot = any (pp.preferred_time_slots)
      and (cardinality(pp.preferred_formats) = 0 or v_card.format = any (pp.preferred_formats))
      -- 아래 조건은 apply_to_match와 같습니다. 신청할 수 없는 매치는 추천하지 않습니다.
      and (
        (v_card.ntrp_min is null and v_card.ntrp_max is null)
        or pp.ntrp_value between coalesce(v_card.ntrp_min, 1.0) and coalesce(v_card.ntrp_max, 4.0)
      )
      and (not v_card.same_gender_only or pp.gender = v_card.host_gender)
      and (
        (v_card.recruit_male is null and v_card.recruit_female is null)
        or case pp.gender
          when 'MALE' then coalesce(v_card.recruit_male, 0)
          when 'FEMALE' then coalesce(v_card.recruit_female, 0)
          else 0
        end > 0
      )
      and (
        cardinality(v_card.preferred_age_groups) = 0
        or pp.age_group = any (v_card.preferred_age_groups)
      )
      and not exists (
        select 1
        from public.notifications n
        where n.user_id = pp.user_id
          and n.type = 'MATCH_RECOMMENDED'
          and n.created_at > now() - interval '6 hours'
      )
  loop
    perform private.notify(
      r.user_id,
      'RECOMMENDATION',
      'MATCH_RECOMMENDED',
      '새 매치 추천이 있어요',
      v_body,
      v_card.host_id,
      p_match_id
    );
    v_sent := v_sent + 1;
  end loop;
  return v_sent;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. 매치가 열리거나 취소될 때
-- ---------------------------------------------------------------------------
create function private.notify_on_match_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  if tg_op = 'INSERT' then
    if new.origin = 'HOST' and new.status = 'OPEN' and new.starts_at > now() then
      perform private.recommend_match(new.id);
    end if;
    return null;
  end if;

  -- 취소 → 호스트를 뺀 참가자. 같은 트랜잭션에서 참가 상태를 먼저 바꿨어도 알리도록
  -- 방금(now()) 상태가 바뀐 행도 함께 봅니다.
  if new.status = 'CANCELED' and old.status is distinct from 'CANCELED' then
    for r in
      select mp.user_id
      from public.match_participants mp
      where mp.match_id = new.id
        and mp.user_id <> new.host_id
        and mp.user_id::text not like '5eed0000-%'
        and (
          mp.status in ('PENDING', 'PAYMENT_PENDING', 'CONFIRMED')
          or mp.status_changed_at = now()
        )
    loop
      perform private.notify_once(
        r.user_id,
        'PARTICIPATION',
        'MATCH_CANCELED',
        '매치가 취소됐어요',
        private.notification_match_summary(new.id),
        new.host_id,
        new.id
      );
    end loop;
    return null;
  end if;

  -- 인원 미달 매치를 지금 인원으로 진행하면(정원을 줄임) 확정 인원이 정원만큼 찹니다.
  if new.capacity < old.capacity then
    perform private.notify_match_confirmed(new.id);
  end if;
  return null;
end;
$$;

create trigger notify_on_match_change
  after insert or update of status, capacity on public.matches
  for each row
  execute function private.notify_on_match_change();

-- ---------------------------------------------------------------------------
-- 6. 경기 전날 알림: 매시간 돌고, 서울 9시부터 내일 경기의 확정 참가자에게 한 번 보냅니다.
--    확정 참가자가 2명 이상인 매치만 봅니다(호스트 혼자 남은 매치는 보내지 않음).
-- ---------------------------------------------------------------------------
create function private.send_match_reminders(p_now timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_local timestamp := p_now at time zone 'Asia/Seoul';
  v_tomorrow date := (p_now at time zone 'Asia/Seoul')::date + 1;
  v_sent integer := 0;
  r record;
begin
  if extract(hour from v_local) < 9 then
    return 0;
  end if;

  for r in
    select
      mp.user_id,
      m.id as match_id,
      m.host_id,
      m.starts_at,
      c.name as court_name
    from public.matches m
    join public.courts c on c.id = m.court_id
    join public.match_participants mp on mp.match_id = m.id and mp.status = 'CONFIRMED'
    where m.status = 'OPEN'
      and m.starts_at > p_now
      and m.starts_at < p_now + interval '2 days'
      and (m.starts_at at time zone 'Asia/Seoul')::date = v_tomorrow
      and mp.user_id::text not like '5eed0000-%'
      and (
        select count(*)
        from public.match_participants c2
        where c2.match_id = m.id and c2.status = 'CONFIRMED'
      ) >= 2
      and not exists (
        select 1
        from public.notifications n
        where n.user_id = mp.user_id and n.match_id = m.id and n.type = 'MATCH_REMINDER'
      )
  loop
    perform private.notify(
      r.user_id,
      case when r.user_id = r.host_id then 'HOSTING' else 'PARTICIPATION' end,
      'MATCH_REMINDER',
      '내일 ' || case
        when extract(minute from r.starts_at at time zone 'Asia/Seoul') = 0
          then to_char(r.starts_at at time zone 'Asia/Seoul', 'FMHH24') || '시'
        else to_char(r.starts_at at time zone 'Asia/Seoul', 'FMHH24') || '시 '
          || to_char(r.starts_at at time zone 'Asia/Seoul', 'FMMI') || '분'
      end,
      r.court_name,
      case when r.user_id = r.host_id then null else r.host_id end,
      r.match_id
    );
    v_sent := v_sent + 1;
  end loop;
  return v_sent;
end;
$$;

-- private 함수는 아무에게도 실행 권한을 주지 않습니다(트리거와 pg_cron 작업에서만 실행).
revoke execute on function private.notification_time_label(timestamptz) from public, anon, authenticated;
revoke execute on function private.notification_match_summary(uuid) from public, anon, authenticated;
revoke execute on function private.notification_format_label(text, boolean, text) from public, anon, authenticated;
revoke execute on function private.notification_ntrp_label(numeric, numeric) from public, anon, authenticated;
revoke execute on function private.notify_once(uuid, text, text, text, text, uuid, uuid) from public, anon, authenticated;
revoke execute on function private.notify_match_confirmed(uuid) from public, anon, authenticated;
revoke execute on function private.notify_on_participant_change() from public, anon, authenticated;
revoke execute on function private.notify_on_proposal_insert() from public, anon, authenticated;
revoke execute on function private.recommend_match(uuid) from public, anon, authenticated;
revoke execute on function private.notify_on_match_change() from public, anon, authenticated;
revoke execute on function private.send_match_reminders(timestamptz) from public, anon, authenticated;

-- 매시 10분(UTC 기준 매시간)에 실행합니다. 같은 이름의 작업이 있으면 바꿔서 하나만 남깁니다.
select cron.schedule(
  'rallit-match-reminder',
  '10 * * * *',
  'select private.send_match_reminders()'
);
