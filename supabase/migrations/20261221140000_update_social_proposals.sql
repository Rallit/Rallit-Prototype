-- 플레이어 소셜·경기 제안 트랙(PLY-01~03)의 DB 변경입니다.
--
-- 1. 경기 제안 보내기: 프로필 완성 확인(RL001)을 뺍니다. 프로필 완성 화면(PLY-04)을 쓰지 않기로 했습니다.
-- 2. 제안 수락: 결제(PG)를 보류해서, 수락하면 참가비와 상관없이 바로 참가 확정(CONFIRMED)입니다.
-- 3. 거절 되돌리기: 받은 제안을 거절한 뒤 스낵바의 [취소]로 응답 대기로 되돌립니다.
-- 4. 소셜 화면용 제안 목록: 기존 list_my_proposals에 상대 성별·나이대, 코트 주소,
--    정원·참가 인원, 모집 마감, 참가자 목록을 더한 새 함수입니다. (기존 함수는 그대로 둡니다)
-- 5. 최근 함께한 사람: 최근 진행한 3개 매치(기존 5개)의 다른 참가자입니다.
-- 6. 경기 제안 받을 플레이어: 프로필 완성 여부 대신 활동 지역·선호 시간대가 있는지로 비교합니다.

-- ---------------------------------------------------------------------------
-- 1. 경기 제안 보내기
-- ---------------------------------------------------------------------------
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

  -- 내가 연 매치로 제안하면 그 매치의 모집 마감도 넘지 않게 합니다(least는 null을 건너뜁니다).
  v_respond_by := least(
    now() + interval '24 hours',
    v_starts - interval '1 hour',
    case when v_mode = 'EXISTING_MATCH' then v_card.recruit_closes_at end
  );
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

-- ---------------------------------------------------------------------------
-- 2. 제안 수락: 참가비와 상관없이 바로 참가 확정
--    반환 모양은 그대로 둡니다(participant_status는 항상 CONFIRMED, payment_due_at은 null).
--    paid_at에는 예전 0원 제안과 같이 확정 시각을 넣습니다.
-- ---------------------------------------------------------------------------
create or replace function private.accept_proposal(
  p_user_id uuid,
  p_proposal_id uuid,
  p_at timestamptz default now()
)
returns table (
  match_id uuid,
  participant_status text,
  payment_due_at timestamptz,
  canceled_application_count integer
)
language plpgsql
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := p_user_id;
  v_p public.match_proposals;
  v_card public.match_cards;
  v_match_id uuid;
  v_canceled integer;
begin
  select * into v_p from public.match_proposals mp where mp.id = p_proposal_id for update;
  if v_p.id is null or v_p.receiver_id <> v_uid then
    raise exception '제안을 찾지 못했어요.' using errcode = 'RL005';
  end if;
  if v_p.status = 'EXPIRED' then
    raise exception '응답 기한이 지난 제안이에요.' using errcode = 'RL003';
  end if;
  if v_p.status <> 'PENDING' then
    raise exception '이미 응답한 제안이에요.' using errcode = 'RL004';
  end if;

  if v_p.mode = 'EXISTING_MATCH' then
    -- 매치 행을 잠근 뒤 인원을 셉니다. 동시에 수락해도 정원을 넘지 않습니다.
    perform 1 from public.matches m where m.id = v_p.match_id for update;
    select * into v_card from public.match_cards mc where mc.id = v_p.match_id;
    if v_card.id is null
      or v_card.match_state in ('CANCELED', 'FINISHED', 'CLOSED')
      or v_card.recruit_closes_at <= p_at then
      raise exception '모집이 끝난 매치라 수락할 수 없어요.' using errcode = 'RL004';
    end if;
    if v_card.active_count >= v_card.capacity then
      raise exception '정원이 다 차서 수락할 수 없어요.' using errcode = 'RL002';
    end if;
    v_match_id := v_p.match_id;
  else
    insert into public.matches (
      host_id, match_type, format, starts_at, ends_at, court_id, court_note,
      fee_per_person, capacity, ntrp_min, ntrp_max, origin
    )
    values (
      v_p.sender_id, v_p.match_type, v_p.format, v_p.starts_at, v_p.ends_at, v_p.court_id,
      v_p.court_note, v_p.fee_per_person, private.capacity_for(v_p.format),
      v_p.ntrp_min, v_p.ntrp_max, 'PROPOSAL'
    )
    returning id into v_match_id;

    insert into public.match_participants (match_id, user_id, status, source)
    values (v_match_id, v_p.sender_id, 'CONFIRMED', 'HOST');
  end if;

  insert into public.match_participants (
    match_id, user_id, status, source, payment_due_at, paid_at, status_changed_at
  )
  values (v_match_id, v_uid, 'CONFIRMED', 'PROPOSAL', null, p_at, p_at)
  on conflict (match_id, user_id) do update
    set status = excluded.status,
        source = excluded.source,
        payment_due_at = excluded.payment_due_at,
        paid_at = excluded.paid_at,
        status_changed_at = excluded.status_changed_at;

  update public.match_proposals
  set status = 'ACCEPTED', responded_at = p_at, match_id = v_match_id
  where id = v_p.id;

  -- 같은 시간대에 넣어 둔 수락 대기 신청은 자동으로 취소합니다.
  with canceled as (
    update public.match_participants mp
    set status = 'CANCELED', status_changed_at = p_at
    from public.matches m
    where m.id = mp.match_id
      and mp.user_id = v_uid
      and mp.status = 'PENDING'
      and mp.match_id <> v_match_id
      and m.starts_at < v_p.ends_at
      and m.ends_at > v_p.starts_at
    returning mp.id
  )
  select count(*)::integer into v_canceled from canceled;

  return query select v_match_id, 'CONFIRMED'::text, null::timestamptz, v_canceled;
end;
$$;

revoke execute on function private.accept_proposal(uuid, uuid, timestamptz)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. 거절 되돌리기 (PLY-03-02 스낵바 [취소])
--    받은 사람만, 거절한 제안을 응답 기한 안에서만 응답 대기로 되돌립니다.
--    양쪽에서 지운 표시도 함께 지워, 되돌린 제안이 보낸 사람에게도 다시 보이게 합니다.
--    그사이 같은 사람이 새 제안을 보냈으면 되돌리지 않습니다(RL007).
-- ---------------------------------------------------------------------------
create or replace function public.undo_reject_match_proposal(p_proposal_id uuid)
returns public.match_proposals
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_row public.match_proposals;
begin
  perform private.settle_due_items();

  select * into v_row from public.match_proposals mp where mp.id = p_proposal_id for update;
  if v_row.id is null or v_row.receiver_id <> v_uid then
    raise exception '제안을 찾지 못했어요.' using errcode = 'RL005';
  end if;
  if v_row.status <> 'REJECTED' then
    raise exception '되돌릴 수 없는 제안이에요.' using errcode = 'RL004';
  end if;
  if v_row.respond_by <= now() then
    raise exception '응답 기한이 지나 되돌릴 수 없어요.' using errcode = 'RL003';
  end if;

  begin
    update public.match_proposals
    set status = 'PENDING', responded_at = null, receiver_hidden_at = null, sender_hidden_at = null
    where id = v_row.id
    returning * into v_row;
  exception when unique_violation then
    raise exception '같은 플레이어의 새 제안이 있어 되돌릴 수 없어요.' using errcode = 'RL007';
  end;
  return v_row;
end;
$$;

revoke execute on function public.undo_reject_match_proposal(uuid) from public, anon;
grant execute on function public.undo_reject_match_proposal(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. 소셜 화면용 제안 목록
--    보이는 범위는 list_my_proposals와 같습니다(지우지 않은 것 중 응답 대기, 또는 응답·만료 뒤 7일 안).
--    participants: 매치가 있으면 그 매치의 참가 확정·입금 대기 인원(호스트 먼저),
--    새로 입력한 제안이 아직 수락 전이면 보낸 사람 한 명(호스트)입니다.
-- ---------------------------------------------------------------------------
create or replace function public.list_social_proposals()
returns table (
  id uuid,
  direction text,
  status text,
  mode text,
  counterpart_id uuid,
  counterpart_nickname text,
  counterpart_ntrp text,
  counterpart_tennis_started_on date,
  counterpart_month_rank integer,
  counterpart_gender text,
  counterpart_age_group text,
  sender_id uuid,
  match_id uuid,
  match_type text,
  format text,
  starts_at timestamptz,
  ends_at timestamptz,
  court_id uuid,
  court_name text,
  court_district text,
  court_address text,
  court_note text,
  fee_per_person integer,
  ntrp_min numeric,
  ntrp_max numeric,
  capacity integer,
  active_count integer,
  recruit_closes_at timestamptz,
  message text,
  respond_by timestamptz,
  responded_at timestamptz,
  created_at timestamptz,
  participants jsonb
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := private.current_user_id();
begin
  perform private.settle_due_items();

  return query
  with ranks as (
    select mr.user_id, mr.points_rank from private.month_ranks() mr
  ),
  visible as (
    select p.*
    from public.match_proposals p
    where (
        (p.sender_id = v_uid and p.sender_hidden_at is null)
        or (p.receiver_id = v_uid and p.receiver_hidden_at is null)
      )
      and (
        p.status = 'PENDING'
        or coalesce(p.responded_at, p.respond_by) > now() - interval '7 days'
      )
  )
  select
    p.id,
    case when p.sender_id = v_uid then 'SENT' else 'RECEIVED' end,
    p.status,
    p.mode,
    cp.user_id,
    cp.nickname,
    cp.ntrp,
    cp.tennis_started_on,
    cr.points_rank,
    cp.gender,
    cp.age_group,
    p.sender_id,
    p.match_id,
    p.match_type,
    p.format,
    p.starts_at,
    p.ends_at,
    p.court_id,
    c.name,
    c.district,
    c.address,
    p.court_note,
    p.fee_per_person,
    p.ntrp_min,
    p.ntrp_max,
    coalesce(mc.capacity, private.capacity_for(p.format))::integer,
    coalesce(mc.active_count, 1)::integer,
    mc.recruit_closes_at,
    p.message,
    p.respond_by,
    p.responded_at,
    p.created_at,
    case
      when p.match_id is not null then coalesce((
        select jsonb_agg(jsonb_build_object(
          'user_id', pp.user_id,
          'nickname', pp.nickname,
          'ntrp', pp.ntrp,
          'tennis_started_on', pp.tennis_started_on,
          'month_rank', r.points_rank,
          'is_host', mp.source = 'HOST'
        ) order by (mp.source = 'HOST') desc, mp.created_at)
        from public.match_participants mp
        join public.player_profiles pp on pp.user_id = mp.user_id
        left join ranks r on r.user_id = mp.user_id
        where mp.match_id = p.match_id
          and mp.status in ('CONFIRMED', 'PAYMENT_PENDING')
      ), '[]'::jsonb)
      else (
        select jsonb_build_array(jsonb_build_object(
          'user_id', sp.user_id,
          'nickname', sp.nickname,
          'ntrp', sp.ntrp,
          'tennis_started_on', sp.tennis_started_on,
          'month_rank', r.points_rank,
          'is_host', true
        ))
        from public.player_profiles sp
        left join ranks r on r.user_id = sp.user_id
        where sp.user_id = p.sender_id
      )
    end
  from visible p
  join public.player_profiles cp
    on cp.user_id = case when p.sender_id = v_uid then p.receiver_id else p.sender_id end
  join public.courts c on c.id = p.court_id
  left join public.match_cards mc on mc.id = p.match_id
  left join ranks cr on cr.user_id = cp.user_id
  order by p.created_at desc;
end;
$$;

revoke execute on function public.list_social_proposals() from public, anon;
grant execute on function public.list_social_proposals() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. 최근 함께한 사람: 최근 진행한 3개 매치의 다른 참가자 (PLY-02-01)
-- ---------------------------------------------------------------------------
create or replace function public.list_recent_partners()
returns table (
  user_id uuid,
  nickname text,
  ntrp text,
  tennis_started_on date,
  accepts_proposals boolean,
  month_rank integer,
  last_played_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := private.current_user_id();
begin
  return query
  with my_matches as (
    select m.id, m.starts_at
    from public.match_participants mp
    join public.matches m on m.id = mp.match_id
    where mp.user_id = v_uid
      and mp.status = 'CONFIRMED'
      and m.status = 'OPEN'
      and m.starts_at < now()
    order by m.starts_at desc
    limit 3
  ),
  partners as (
    select o.user_id, max(mm.starts_at) as last_played_at
    from my_matches mm
    join public.match_participants o
      on o.match_id = mm.id and o.status = 'CONFIRMED' and o.user_id <> v_uid
    group by o.user_id
  )
  select
    pp.user_id, pp.nickname, pp.ntrp, pp.tennis_started_on, pp.accepts_proposals,
    mr.points_rank, pa.last_played_at
  from partners pa
  join public.player_profiles pp on pp.user_id = pa.user_id
  left join private.month_ranks() mr on mr.user_id = pa.user_id
  order by pa.last_played_at desc, pp.nickname;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. 경기 제안 받을 플레이어 (PLY-02-01 추천 플레이어)
--    같은 동네·시간 맞음은 서로 값이 있을 때만 겹침으로 봅니다(빈 배열은 겹치지 않음).
-- ---------------------------------------------------------------------------
create or replace function public.list_proposal_players()
returns table (
  user_id uuid,
  nickname text,
  ntrp text,
  tennis_started_on date,
  activity_districts text[],
  preferred_time_slots text[],
  preferred_formats text[],
  month_rank integer,
  similar_level boolean,
  same_area boolean,
  time_match boolean
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := private.current_user_id();
  v_me public.player_profiles;
begin
  select * into v_me from public.player_profiles where user_id = v_uid;

  return query
  with candidates as (
    select
      pp.*,
      (pp.ntrp_value is not null and v_me.ntrp_value is not null
        and abs(pp.ntrp_value - v_me.ntrp_value) <= 0.5) as similar_level,
      coalesce(pp.activity_districts && v_me.activity_districts, false) as same_area,
      coalesce(pp.preferred_time_slots && v_me.preferred_time_slots, false) as time_match
    from public.player_profiles pp
    where pp.accepts_proposals
      and pp.onboarding_completed
      and pp.user_id <> v_uid
  )
  select
    c.user_id, c.nickname, c.ntrp, c.tennis_started_on, c.activity_districts,
    c.preferred_time_slots, c.preferred_formats, mr.points_rank,
    c.similar_level, c.same_area, c.time_match
  from candidates c
  left join private.month_ranks() mr on mr.user_id = c.user_id
  order by
    (c.similar_level::integer + c.same_area::integer + c.time_match::integer) desc,
    abs(coalesce(c.ntrp_value, 3.0) - coalesce(v_me.ntrp_value, 3.0)),
    mr.points_rank nulls last,
    c.nickname;
end;
$$;
