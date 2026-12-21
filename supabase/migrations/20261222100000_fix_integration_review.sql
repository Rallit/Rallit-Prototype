-- 통합 검토에서 나온 매치 흐름 문제를 고칩니다. 함수와 트리거만 더하거나 바꾸고, 테이블 구조는 바꾸지 않습니다.
--
-- 1. 모집 마감 기본값: 새 매치는 경기 시작 24시간 전에 모집을 마감합니다(Figma 매치 상세의
--    "12.23 (토) 14시" 매치 → "12.22(금) 14시 모집 마감"). 시작까지 24시간이 안 남은 매치는 시작 시각까지 모집합니다.
--    지금까지는 마감이 늘 비어 있어(= 시작 시각) 인원 미달 결정(MCH-02-06)이 나올 수 없었습니다.
-- 2. 인원 미달 자동 연장: 마감이 지나고 6시간 안에 호스트가 고르지 않으면 마감을 24시간(늦어도 경기 시작) 늘립니다.
--    결정 카드의 "별도 선택이 없으면 모집이 자동 연장됩니다"와 맞춥니다.
-- 3. "지금 인원으로 진행": 정원이 늘 경기 방식의 인원과 같아 성공할 수 없었습니다. 확정 인원이 2명 이상이면
--    지금 인원으로 정원을 줄여 진행합니다.
-- 4. 끝난 매치로 보낸 제안 정리: 취소됐거나 정원이 찼거나 시작한 매치로 보낸 응답 대기 제안은 취소(CANCELED)로 닫습니다.
-- 5. 내가 연 매치로 보낸 제안의 성별 조건: 보낼 때와 수락할 때 공개 신청과 같은 동성만·성별 모집 인원 검사를 합니다.
-- 6. 결과 미리 보기(peek_match_games): 지난 매치 상세(MY-02-02)는 결과를 읽어도 "결과 확인" 할 일을 지우지 않습니다.

-- ===========================================================================
-- 1. 모집 마감 기본값
-- ===========================================================================

create or replace function private.set_default_recruit_deadline()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.recruit_closes_at is null and new.starts_at - interval '24 hours' > now() then
    new.recruit_closes_at := new.starts_at - interval '24 hours';
  end if;
  return new;
end;
$$;

comment on function private.set_default_recruit_deadline() is
  '새 매치의 모집 마감을 경기 시작 24시간 전으로 채웁니다. 24시간이 안 남았으면 비워 두어 시작 시각까지 모집합니다.';

drop trigger if exists matches_default_recruit_deadline on public.matches;
create trigger matches_default_recruit_deadline
  before insert on public.matches
  for each row execute function private.set_default_recruit_deadline();

revoke execute on function private.set_default_recruit_deadline() from public, anon, authenticated;

-- ===========================================================================
-- 2·4. 상태 정리: 20261221160000의 내용에 인원 미달 자동 연장과 끝난 매치의 제안 정리를 더합니다.
-- ===========================================================================

create or replace function private.settle_match_status()
returns void
language plpgsql
volatile
set search_path = ''
as $$
begin
  -- 결제가 없어져 입금 대기는 더 생기지 않습니다. 남은 행은 기한 안이면 참가 확정으로 바꿉니다.
  -- (기한이 지난 행은 settle_due_items가 지금처럼 만료로 바꿉니다.)
  update public.match_participants mp
  set status = 'CONFIRMED', status_changed_at = now()
  from public.matches m
  where m.id = mp.match_id
    and mp.status = 'PAYMENT_PENDING'
    and mp.payment_due_at > now()
    and m.status = 'OPEN'
    and m.starts_at > now();

  -- 호스트가 24시간(늦어도 경기 시작) 안에 답하지 않은 신청은 만료됩니다.
  update public.match_participants mp
  set status = 'EXPIRED',
      status_changed_at = least(mp.status_changed_at + interval '24 hours', m.starts_at)
  from public.matches m
  where m.id = mp.match_id
    and mp.status = 'PENDING'
    and mp.source = 'APPLICATION'
    and least(mp.status_changed_at + interval '24 hours', m.starts_at) <= now();

  -- 모집 마감이 지나고 6시간 동안 호스트가 고르지 않은 인원 미달 매치는 모집을 자동으로 늘립니다.
  update public.matches m
  set recruit_closes_at = least(m.recruit_closes_at + interval '24 hours', m.starts_at)
  from public.match_cards mc
  where mc.id = m.id
    and mc.match_state = 'RECRUITING'
    and m.recruit_closes_at is not null
    and m.recruit_closes_at < m.starts_at
    and m.recruit_closes_at + interval '6 hours' <= now()
    and m.starts_at > now();

  -- 취소됐거나 정원이 찼거나 시작한 매치로 보낸 응답 대기 제안은 닫습니다.
  update public.match_proposals p
  set status = 'CANCELED', responded_at = now()
  from public.match_cards mc
  where mc.id = p.match_id
    and p.status = 'PENDING'
    and p.mode = 'EXISTING_MATCH'
    and mc.match_state in ('CANCELED', 'CONFIRMED', 'CLOSED', 'FINISHED');
end;
$$;

comment on function private.settle_match_status() is
  '매치 참가 상태 정리: 남은 입금 대기 확정, 답 없는 신청 만료, 인원 미달 자동 연장, 끝난 매치의 제안 닫기.';

revoke execute on function private.settle_match_status() from public, anon, authenticated;

-- ===========================================================================
-- 3. 인원 미달 결정: "지금 인원으로 진행"은 확정 인원 2명 이상이면 됩니다.
-- ===========================================================================

create or replace function public.decide_underfilled_match(p_match_id uuid, p_decision text)
returns public.matches
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_match public.matches;
  v_card public.match_cards;
begin
  perform private.settle_due_items();

  if p_decision is null or p_decision not in ('EXTEND', 'PROCEED') then
    raise exception '결정을 골라주세요.' using errcode = 'RL006';
  end if;

  select * into v_match from public.matches m where m.id = p_match_id for update;
  if v_match.id is null or v_match.host_id <> v_uid then
    raise exception '내가 연 매치가 아니에요.' using errcode = 'RL005';
  end if;
  select * into v_card from public.match_cards mc where mc.id = p_match_id;
  if v_card.match_state <> 'RECRUITING'
    or v_match.recruit_closes_at is null
    or v_match.recruit_closes_at > now() then
    raise exception '인원 미달 결정을 할 수 있는 매치가 아니에요.' using errcode = 'RL004';
  end if;

  if p_decision = 'EXTEND' then
    update public.matches
    set recruit_closes_at = least(now() + interval '24 hours', starts_at)
    where id = p_match_id
    returning * into v_match;
    return v_match;
  end if;

  if v_card.confirmed_count < 2 then
    raise exception '확정된 참가자가 2명 이상이어야 지금 인원으로 진행할 수 있어요.'
      using errcode = 'RL002';
  end if;

  update public.matches
  set capacity = v_card.confirmed_count,
      recruit_male = null,
      recruit_female = null
  where id = p_match_id
  returning * into v_match;

  update public.match_participants
  set status = 'EXPIRED', status_changed_at = now()
  where match_id = p_match_id and status in ('PENDING', 'PAYMENT_PENDING');

  return v_match;
end;
$$;

revoke execute on function public.decide_underfilled_match(uuid, text) from public, anon;
grant execute on function public.decide_underfilled_match(uuid, text) to authenticated;

-- ===========================================================================
-- 5. 내가 연 매치로 보낸 제안의 성별 조건
-- ===========================================================================

-- 매치의 성별 조건(동성만, 성별 모집 인원)에 맞지 않는 이유. 맞으면 null.
create or replace function private.proposal_gender_message(p_card public.match_cards, p_user_id uuid)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_gender text;
begin
  if p_card.same_gender_only then
    select pp.gender into v_gender from public.player_profiles pp where pp.user_id = p_user_id;
    if v_gender is null or v_gender is distinct from p_card.host_gender then
      return '동성만 모집하는 매치라 함께할 수 없어요.';
    end if;
  end if;
  return private.gender_slot_full_message(p_card, p_user_id);
end;
$$;

-- 제안을 보낼 때: 내가 연 매치로 보내는 제안은 받는 사람이 성별 조건에 맞아야 합니다.
create or replace function private.check_proposal_match_conditions()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_card public.match_cards;
begin
  if new.mode <> 'EXISTING_MATCH' or new.match_id is null then
    return new;
  end if;
  select * into v_card from public.match_cards mc where mc.id = new.match_id;
  if v_card.id is not null and private.proposal_gender_message(v_card, new.receiver_id) is not null then
    raise exception '이 플레이어는 매치의 성별 조건에 맞지 않아 제안할 수 없어요.' using errcode = 'RL006';
  end if;
  return new;
end;
$$;

drop trigger if exists match_proposals_check_match_conditions on public.match_proposals;
create trigger match_proposals_check_match_conditions
  before insert on public.match_proposals
  for each row execute function private.check_proposal_match_conditions();

-- 제안을 수락할 때: 호스트가 연 매치에 제안으로 들어오는 참가자도 성별 조건을 봅니다.
-- 제안 수락으로 새로 만든 매치(origin PROPOSAL)는 성별 조건이 없어 검사하지 않습니다.
create or replace function private.check_proposal_join_conditions()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_card public.match_cards;
  v_message text;
begin
  if new.source <> 'PROPOSAL' or new.status <> 'CONFIRMED' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status = 'CONFIRMED' and old.source = 'PROPOSAL' then
    return new;
  end if;
  select * into v_card from public.match_cards mc where mc.id = new.match_id;
  if v_card.id is null or v_card.host_id = new.user_id or v_card.origin <> 'HOST' then
    return new;
  end if;
  v_message := private.proposal_gender_message(v_card, new.user_id);
  if v_message is not null then
    raise exception '%', v_message using errcode = 'RL002';
  end if;
  return new;
end;
$$;

drop trigger if exists match_participants_check_proposal_join on public.match_participants;
create trigger match_participants_check_proposal_join
  before insert or update of status, source on public.match_participants
  for each row execute function private.check_proposal_join_conditions();

revoke execute on function private.proposal_gender_message(public.match_cards, uuid)
  from public, anon, authenticated;
revoke execute on function private.check_proposal_match_conditions() from public, anon, authenticated;
revoke execute on function private.check_proposal_join_conditions() from public, anon, authenticated;

-- ===========================================================================
-- 6. 결과 미리 보기: get_match_games와 같은 결과를 돌려주되, 결과 화면을 본 시각은 그대로 둡니다.
-- ===========================================================================

create or replace function public.peek_match_games(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_prev timestamptz;
  v_result jsonb;
begin
  select r.read_at into v_prev
  from public.match_game_reads r
  where r.match_id = p_match_id and r.user_id = v_uid;

  v_result := public.get_match_games(p_match_id);

  -- get_match_games가 남긴 본 시각을 앞의 값으로 되돌립니다. 처음 보는 경우 '-infinity'는
  -- list_my_result_tasks에서 "본 적 없음"과 같습니다.
  update public.match_game_reads r
  set read_at = coalesce(v_prev, '-infinity'::timestamptz)
  where r.match_id = p_match_id and r.user_id = v_uid;

  return v_result;
end;
$$;

comment on function public.peek_match_games(uuid) is
  '결과 요약용 조회(지난 매치 상세). 결과 화면을 본 시각을 바꾸지 않아 결과 확인 할 일이 남습니다.';

revoke execute on function public.peek_match_games(uuid) from public, anon;
grant execute on function public.peek_match_games(uuid) to authenticated;
