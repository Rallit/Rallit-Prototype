-- 앱 안 알림(HOME-05). 푸시는 보내지 않고 알림 목록에만 쌓는다.
-- 알림은 private.notify로만 만든다. 각 기능의 함수나 트리거가 이 함수를 부른다.
-- 사용자는 자기 알림만 읽고, 읽음 시각(read_at)만 바꿀 수 있다.

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- 알림 목록의 필터 칩: PARTICIPATION 참가 매치, HOSTING 내가 연 매치, RECOMMENDATION 추천 매치
  category text not null
    check (category in ('PARTICIPATION', 'HOSTING', 'RECOMMENDATION')),
  -- 알림 종류. 예: APPLICATION_RECEIVED, APPLICATION_ACCEPTED, PROPOSAL_RECEIVED,
  -- MATCH_CONFIRMED, MATCH_CANCELED, MATCH_REMINDER, NOT_ENOUGH_PLAYERS, RESULT_REQUESTED
  type text not null check (type ~ '^[A-Z_]{3,40}$'),
  title text not null check (char_length(title) <= 60),
  body text not null default '' check (char_length(body) <= 120),
  -- 사진을 보여 줄 사람(신청자, 호스트, 제안한 사람). 시스템 알림은 비운다.
  actor_id uuid references public.profiles (id) on delete set null,
  match_id uuid references public.matches (id) on delete cascade,
  proposal_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications"
  on public.notifications for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users mark own notifications read" on public.notifications;
create policy "Users mark own notifications read"
  on public.notifications for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- 알림 한 건을 만든다. 시드 플레이어(5eed0000-)는 앱을 쓰지 않으므로 만들지 않는다.
create or replace function private.notify(
  p_user_id uuid,
  p_category text,
  p_type text,
  p_title text,
  p_body text default '',
  p_actor_id uuid default null,
  p_match_id uuid default null,
  p_proposal_id uuid default null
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

  insert into public.notifications (
    user_id, category, type, title, body, actor_id, match_id, proposal_id
  )
  values (
    p_user_id,
    p_category,
    p_type,
    left(p_title, 60),
    left(coalesce(p_body, ''), 120),
    p_actor_id,
    p_match_id,
    p_proposal_id
  );
end;
$$;

revoke all on function private.notify(uuid, text, text, text, text, uuid, uuid, uuid)
  from public, anon, authenticated;
