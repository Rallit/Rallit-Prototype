-- 매치 열기 함수(open_match) 다듬기
-- - 같은 사용자의 매치 열기를 하나씩 처리해, 다시 보낸 요청이 앞 요청과 겹쳐도 잘못된 오류가 나지 않게 합니다.
-- - 같은 요청 id로 다른 값을 보내면 이미 만든 매치를 돌려주지 않고 매치 현황을 확인하라고 알립니다.
-- - 이용 시간은 정각만 받습니다.
-- 참고: 근처 코트는 이제 브라우저에서 거리순으로 정렬해(내 위치를 서버로 보내지 않음) 화면은
-- list_nearby_courts를 부르지 않습니다. 함수는 지우지 않고 남겨 둡니다.

create or replace function public.open_match(
  p_request_id uuid,
  p_court_id uuid,
  p_court_note text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_format text,
  p_is_ranking boolean,
  p_same_gender_only boolean,
  p_recruit_male integer,
  p_recruit_female integer,
  p_ntrp_min numeric,
  p_ntrp_max numeric,
  p_preferred_age_groups text[],
  p_fee_per_person integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_host public.player_profiles;
  v_existing public.matches;
  v_capacity integer;
  v_male integer;
  v_female integer;
  v_type text;
  v_note text := nullif(btrim(coalesce(p_court_note, '')), '');
  v_same_gender boolean := coalesce(p_same_gender_only, false);
  v_ages text[] := array(
    select distinct x from unnest(coalesce(p_preferred_age_groups, '{}')) as t(x) order by x
  );
  v_match_id uuid;
begin
  perform private.settle_due_items();
  v_uid := private.current_user_id();

  -- 같은 사용자의 매치 열기는 하나씩 처리합니다. 결과를 모른 채 다시 보낸 요청이 앞 요청과 겹쳐도
  -- 앞 요청이 끝난 뒤에 요청 id를 확인하므로 "같은 시간에 잡힌 매치" 오류로 잘못 막히지 않습니다.
  perform pg_advisory_xact_lock(hashtextextended('rallit.open_match:' || v_uid::text, 0));

  v_type := case
    when p_format = 'RALLY' then 'RALLY'
    when coalesce(p_is_ranking, false) then 'RANKING'
    else 'GENERAL'
  end;

  if p_request_id is not null then
    select * into v_existing from public.matches m where m.open_request_id = p_request_id;
    if v_existing.id is not null then
      if v_existing.host_id <> v_uid then
        raise exception '매치를 다시 열어 주세요.' using errcode = 'RL007';
      end if;
      -- 같은 요청 id로 값을 바꿔 다시 보내면 이미 만든 매치를 바뀐 값인 것처럼 돌려주지 않습니다.
      if v_existing.court_id is distinct from p_court_id
        or v_existing.court_note is distinct from v_note
        or v_existing.starts_at is distinct from p_starts_at
        or v_existing.ends_at is distinct from p_ends_at
        or v_existing.format is distinct from p_format
        or v_existing.match_type is distinct from v_type
        or v_existing.same_gender_only is distinct from v_same_gender
        or v_existing.recruit_male is distinct from p_recruit_male
        or v_existing.recruit_female is distinct from p_recruit_female
        or v_existing.ntrp_min is distinct from p_ntrp_min
        or v_existing.ntrp_max is distinct from p_ntrp_max
        or v_existing.preferred_age_groups is distinct from v_ages
        or v_existing.fee_per_person is distinct from p_fee_per_person then
        raise exception '이미 등록된 매치가 있어요. 매치 현황에서 확인해 주세요.' using errcode = 'RL007';
      end if;
      return v_existing.id;
    end if;
  end if;

  select * into v_host from public.player_profiles pp where pp.user_id = v_uid;
  if v_host.user_id is null or not v_host.onboarding_completed or v_host.gender is null then
    raise exception '매치를 열려면 먼저 프로필을 완성해 주세요.' using errcode = 'RL001';
  end if;

  if p_format is null or p_format not in ('SINGLES', 'RALLY', 'DOUBLES', 'MIXED_DOUBLES') then
    raise exception '매치 유형을 다시 골라 주세요.' using errcode = 'RL006';
  end if;
  if coalesce(p_is_ranking, false) and p_format = 'RALLY' then
    raise exception '랠리는 랭킹 매치로 열 수 없어요.' using errcode = 'RL006';
  end if;

  if p_court_id is null or not exists (select 1 from public.courts c where c.id = p_court_id) then
    raise exception '코트를 다시 골라 주세요.' using errcode = 'RL006';
  end if;
  if char_length(v_note) > 20 then
    raise exception '코트 번호는 20자까지 적을 수 있어요.' using errcode = 'RL006';
  end if;

  if p_starts_at is null or p_ends_at is null then
    raise exception '이용 시간을 골라 주세요.' using errcode = 'RL006';
  end if;
  if date_trunc('hour', p_starts_at at time zone 'Asia/Seoul') <> p_starts_at at time zone 'Asia/Seoul'
    or date_trunc('hour', p_ends_at at time zone 'Asia/Seoul') <> p_ends_at at time zone 'Asia/Seoul' then
    raise exception '이용 시간을 다시 확인해 주세요.' using errcode = 'RL006';
  end if;
  if p_starts_at <= now() then
    raise exception '선택한 시간이 지났어요. 다른 시간을 선택해주세요.' using errcode = 'RL003';
  end if;
  if p_ends_at <= p_starts_at or p_ends_at - p_starts_at > interval '24 hours' then
    raise exception '이용 시간을 다시 확인해 주세요.' using errcode = 'RL006';
  end if;
  if p_starts_at > now() + interval '15 days' then
    raise exception '2주 안의 날짜만 고를 수 있어요.' using errcode = 'RL006';
  end if;

  if p_fee_per_person is null or p_fee_per_person not between 0 and 100000 then
    raise exception '참가비는 0원에서 100,000원 사이로 적어 주세요.' using errcode = 'RL006';
  end if;

  v_capacity := private.capacity_for(p_format);
  if p_recruit_male is null or p_recruit_female is null
    or p_recruit_male < 0 or p_recruit_female < 0
    or p_recruit_male + p_recruit_female <> v_capacity - 1 then
    raise exception '모집 인원을 다시 확인해 주세요.' using errcode = 'RL006';
  end if;
  v_male := p_recruit_male + case when v_host.gender = 'MALE' then 1 else 0 end;
  v_female := p_recruit_female + case when v_host.gender = 'FEMALE' then 1 else 0 end;
  if p_format = 'MIXED_DOUBLES' and (v_male <> 2 or v_female <> 2) then
    raise exception '혼합복식은 남자 2명, 여자 2명이 함께해요.' using errcode = 'RL006';
  end if;
  if v_same_gender then
    if p_format = 'MIXED_DOUBLES' then
      raise exception '혼합복식은 동성만 모집할 수 없어요.' using errcode = 'RL006';
    end if;
    if (v_host.gender = 'MALE' and p_recruit_female > 0)
      or (v_host.gender = 'FEMALE' and p_recruit_male > 0) then
      raise exception '동성만 모집할 때는 다른 성별 인원을 0명으로 해 주세요.' using errcode = 'RL006';
    end if;
  end if;

  if p_ntrp_min is null
    or p_ntrp_min not between 1.0 and 4.0
    or p_ntrp_min * 2 <> floor(p_ntrp_min * 2)
    or (p_ntrp_max is not null and (
      p_ntrp_max not between p_ntrp_min and 4.0
      or p_ntrp_max * 2 <> floor(p_ntrp_max * 2)
    )) then
    raise exception '권장 NTRP를 다시 골라 주세요.' using errcode = 'RL006';
  end if;

  if private.has_match_between(v_uid, p_starts_at, p_ends_at) then
    raise exception '같은 시간에 잡힌 매치가 있어요.' using errcode = 'RL007';
  end if;

  begin
    insert into public.matches (
      host_id, match_type, format, starts_at, ends_at, court_id, court_note,
      fee_per_person, capacity, ntrp_min, ntrp_max, status, origin,
      same_gender_only, recruit_male, recruit_female, preferred_age_groups,
      recruit_closes_at, open_request_id
    )
    values (
      v_uid, v_type, p_format, p_starts_at, p_ends_at, p_court_id, v_note,
      p_fee_per_person, v_capacity, p_ntrp_min, p_ntrp_max, 'OPEN', 'HOST',
      v_same_gender, p_recruit_male, p_recruit_female, v_ages,
      null, p_request_id
    )
    returning id into v_match_id;
  exception
    when unique_violation then
      select * into v_existing from public.matches m where m.open_request_id = p_request_id;
      if v_existing.id is not null and v_existing.host_id = v_uid then
        return v_existing.id;
      end if;
      raise exception '매치를 다시 열어 주세요.' using errcode = 'RL007';
    when check_violation then
      raise exception '고를 수 없는 값이 있어요. 다시 골라 주세요.' using errcode = 'RL006';
  end;

  insert into public.match_participants (match_id, user_id, status, source, status_changed_at)
  values (v_match_id, v_uid, 'CONFIRMED', 'HOST', now());

  return v_match_id;
end;
$$;

revoke execute on function public.open_match(
  uuid, uuid, text, timestamptz, timestamptz, text, boolean, boolean,
  integer, integer, numeric, numeric, text[], integer
) from public, anon;
grant execute on function public.open_match(
  uuid, uuid, text, timestamptz, timestamptz, text, boolean, boolean,
  integer, integer, numeric, numeric, text[], integer
) to authenticated;
