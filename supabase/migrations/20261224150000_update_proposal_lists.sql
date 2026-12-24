-- 12-24 Figma와 12-20 댓글 결정(추천 플레이어 조건, 제안 목록 상태)을 반영합니다.
-- 두 함수 모두 이름, 인자, 반환 모양은 그대로이고 본문만 바꿉니다.
--
-- 1. 소셜 화면의 제안 목록: 수락된 뒤 매치가 취소된 제안을 '취소'로 돌려줍니다.
-- 2. 추천 플레이어: 선호 시간대와 선호 방식을 하나 이상 고른 사람만, 최근 가입순으로 돌려줍니다.

-- ---------------------------------------------------------------------------
-- 1. 소셜 화면용 제안 목록 (PLY-01-03, PLY-01-04, PLY-03-01)
--    match_proposals.status는 바꾸지 않고, 매치 상태를 함께 보고 돌려주는 값만 정합니다.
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
    -- 수락한 뒤 매치가 취소됐으면 '취소'로 보여 줍니다. 저장된 상태(ACCEPTED)는 그대로 둡니다.
    case
      when p.status = 'ACCEPTED' and mc.match_state = 'CANCELED' then 'CANCELED'
      else p.status
    end,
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
-- 2. 추천 플레이어 (PLY-02-01)
--    제안 받기를 켜고, 선호 시간대와 선호 방식을 하나 이상 고른 사람만 나옵니다(나 제외).
--    최근 가입순이고, 가입 시각이 같으면 나와 맞는 이유가 많은 순입니다.
--    탈퇴하면 계정과 함께 player_profiles 행이 지워지므로 따로 거르지 않습니다.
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
      and cardinality(pp.preferred_time_slots) > 0
      and cardinality(pp.preferred_formats) > 0
      and pp.user_id <> v_uid
  )
  select
    c.user_id, c.nickname, c.ntrp, c.tennis_started_on, c.activity_districts,
    c.preferred_time_slots, c.preferred_formats, mr.points_rank,
    c.similar_level, c.same_area, c.time_match
  from candidates c
  join public.profiles p on p.id = c.user_id
  left join private.month_ranks() mr on mr.user_id = c.user_id
  order by
    p.created_at desc,
    (c.similar_level::integer + c.same_area::integer + c.time_match::integer) desc,
    abs(coalesce(c.ntrp_value, 3.0) - coalesce(v_me.ntrp_value, 3.0)),
    mr.points_rank nulls last,
    c.nickname;
end;
$$;

revoke execute on function public.list_proposal_players() from public, anon;
grant execute on function public.list_proposal_players() to authenticated;
