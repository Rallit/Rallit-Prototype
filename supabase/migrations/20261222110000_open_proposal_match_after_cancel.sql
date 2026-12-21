-- 제안으로 잡힌 매치에서 제안을 받은 사람이 참가를 취소하면, 매치를 공개 모집(origin HOST)으로 바꿉니다.
--
-- 이유: 제안 수락 취소 다이얼로그(MCH-04-01b, Figma 3479:40078)는 "직접 검색해서 다시 신청할 수 있어요"라고 안내합니다.
-- 그런데 제안으로 잡힌 매치(origin PROPOSAL)는 홈 목록에 나오지 않고 신청도 받지 않아서,
-- 취소한 사람은 다시 들어올 수 없고 호스트에게는 아무도 찾을 수 없는 '모집중' 매치만 남았습니다.
-- 공개 모집으로 바꾸면 홈에서 찾아 신청할 수 있고(취소한 사람 포함), 호스트는 신청자 관리에서 받을 수 있습니다.
--
-- 바꾸는 것: 함수 1개와 트리거 1개를 더합니다. 테이블 구조와 기존 행은 바꾸지 않습니다.

create or replace function private.open_proposal_match_after_cancel()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'CANCELED'
    and old.status in ('PENDING', 'PAYMENT_PENDING', 'CONFIRMED')
    and new.source = 'PROPOSAL' then
    update public.matches m
    set origin = 'HOST'
    where m.id = new.match_id
      and m.origin = 'PROPOSAL'
      and m.status = 'OPEN'
      and m.starts_at > now()
      and m.host_id <> new.user_id;
  end if;
  return new;
end;
$$;

revoke execute on function private.open_proposal_match_after_cancel() from public, anon, authenticated;

drop trigger if exists match_participants_open_proposal_match on public.match_participants;
create trigger match_participants_open_proposal_match
  after update of status on public.match_participants
  for each row
  execute function private.open_proposal_match_after_cancel();
