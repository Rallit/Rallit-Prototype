-- 공개 모집 매치 참가 신청(HOME-02-02)의 신청할 수 없는 이유를 여섯 가지로 맞춥니다(12-23 매치 상세 명세).
--   모집 마감, 내가 연 매치, 모집하는 성별이 아님, 자리 없음, 이미 신청함, 거절당한 매치
-- 앞 정의(20261221120500)와 다른 점
--   1) 호스트가 거절한 매치에는 다시 신청할 수 없습니다. 만료됐거나 내가 취소한 신청은 다시 할 수 있습니다.
--   2) 권장 NTRP와 선호 나이대는 안내일 뿐이라 신청을 막지 않습니다.
-- 화면(src/features/match-detail/eligibility.ts)도 같은 조건으로 [신청하기]를 막습니다.
-- 검사 순서: 매치 상태 → 모집 마감 → 정원 → 동성만 → 성별 모집 인원 → 중복 신청 → 거절
-- 오류 코드(src/apis/rpcErrors.ts): RL002 정원 참, RL003 마감, RL004 신청할 수 없음, RL007 이미 신청함

create or replace function public.apply_to_match(p_match_id uuid)
returns public.match_participants
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_origin text;
  v_card public.match_cards;
  v_me public.player_profiles;
  v_limit integer;
  v_taken integer;
  v_row public.match_participants;
begin
  perform private.settle_due_items();

  -- 매치 행을 잠근 뒤 인원을 셉니다. 동시에 신청해도 같은 결과를 봅니다.
  select m.origin into v_origin from public.matches m where m.id = p_match_id for update;
  select * into v_card from public.match_cards mc where mc.id = p_match_id;
  if v_card.id is null then
    raise exception '매치를 찾지 못했어요.' using errcode = 'RL004';
  end if;
  if v_card.host_id = v_uid then
    raise exception '내가 연 매치에는 신청할 수 없어요.' using errcode = 'RL004';
  end if;
  if v_origin <> 'HOST' then
    raise exception '공개 모집 매치에만 신청할 수 있어요.' using errcode = 'RL004';
  end if;
  if v_card.match_state <> 'RECRUITING' then
    raise exception '모집 중인 매치에만 신청할 수 있어요.' using errcode = 'RL004';
  end if;
  if v_card.recruit_closes_at <= now() then
    raise exception '모집이 마감된 매치예요.' using errcode = 'RL003';
  end if;
  if v_card.active_count >= v_card.capacity then
    raise exception '정원이 다 찬 매치예요.' using errcode = 'RL002';
  end if;

  select * into v_me from public.player_profiles pp where pp.user_id = v_uid;
  if v_me.user_id is null then
    raise exception '프로필을 찾지 못했어요.' using errcode = 'RL005';
  end if;

  if v_card.same_gender_only
    and (v_me.gender is null or v_card.host_gender is null or v_me.gender <> v_card.host_gender) then
    raise exception '동성만 신청할 수 있는 매치예요.' using errcode = 'RL004';
  end if;

  -- 성별 모집 인원: 둘 다 비어 있으면 정원만 봅니다. 한쪽만 있으면 다른 쪽은 0명 모집으로 봅니다.
  -- 모집 인원은 호스트를 뺀 인원이라, 호스트를 빼고 자리를 차지한 같은 성별 참가자를 셉니다.
  if v_card.recruit_male is not null or v_card.recruit_female is not null then
    if v_me.gender is null then
      raise exception '성별을 알 수 없어 신청할 수 없어요.' using errcode = 'RL004';
    end if;
    v_limit := case v_me.gender
      when 'MALE' then coalesce(v_card.recruit_male, 0)
      else coalesce(v_card.recruit_female, 0)
    end;
    select count(*)::integer into v_taken
    from public.match_participants mp
    join public.player_profiles pp on pp.user_id = mp.user_id
    where mp.match_id = p_match_id
      and mp.user_id <> v_card.host_id
      and pp.gender = v_me.gender
      and (
        mp.status = 'CONFIRMED'
        or (mp.status = 'PAYMENT_PENDING' and mp.payment_due_at > now())
      );
    if v_taken >= v_limit then
      raise exception '%', case when v_me.gender = 'MALE'
          then '남자 모집 인원이 다 찼어요.' else '여자 모집 인원이 다 찼어요.' end
        using errcode = 'RL004';
    end if;
  end if;

  select * into v_row
  from public.match_participants mp
  where mp.match_id = p_match_id and mp.user_id = v_uid
  for update;
  if v_row.id is not null and v_row.status in ('PENDING', 'PAYMENT_PENDING', 'CONFIRMED') then
    raise exception '이미 신청한 매치예요.' using errcode = 'RL007';
  end if;
  if v_row.id is not null and v_row.status = 'REJECTED' then
    raise exception '거절된 매치는 다시 신청할 수 없어요.' using errcode = 'RL004';
  end if;

  insert into public.match_participants (match_id, user_id, status, source, status_changed_at)
  values (p_match_id, v_uid, 'PENDING', 'APPLICATION', now())
  on conflict (match_id, user_id) do update
    set status = 'PENDING',
        source = 'APPLICATION',
        payment_due_at = null,
        paid_at = null,
        status_changed_at = now()
  returning * into v_row;
  return v_row;
end;
$$;

revoke execute on function public.apply_to_match(uuid) from public, anon;
grant execute on function public.apply_to_match(uuid) to authenticated;
