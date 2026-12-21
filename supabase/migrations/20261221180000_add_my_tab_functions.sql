-- 마이 탭(MY-01, MY-02)과 공개 프로필(MY-01-06)에서 쓰는 함수입니다.
-- 테이블은 새로 만들지 않습니다. 지금 있는 매치·참가 기록을 읽고, 내 '경기 제안 받기' 설정만 바꿉니다.

-- 1. 내 매치 이력 (지난 매치 MY-02-01, 마이 메인 MY-01-01의 지난 매치·호스팅한 매치)
-- 내가 연 매치는 상태와 상관없이 모두 돌려줍니다. 끝났지만 나 말고 확정된 사람이 없던 매치는 취소로 봅니다.
-- 참가한 매치는 끝났고 내 참가가 확정이었던 것(완료), 매치가 취소될 때 내가 참가 중이던 것(취소)만 돌려줍니다.
-- 부른 사람의 권한(RLS)으로 읽으므로 다른 사람의 이력은 볼 수 없습니다.
create or replace function public.list_my_match_history()
returns table (
  id uuid,
  host_id uuid,
  host_nickname text,
  match_type text,
  format text,
  starts_at timestamptz,
  ends_at timestamptz,
  court_id uuid,
  court_name text,
  court_district text,
  court_note text,
  fee_per_person integer,
  capacity integer,
  ntrp_min numeric,
  ntrp_max numeric,
  confirmed_count integer,
  active_count integer,
  match_state text,
  cancel_reason text,
  canceled_at timestamptz,
  is_host boolean,
  my_status text,
  history_state text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    mc.id,
    mc.host_id,
    mc.host_nickname,
    mc.match_type,
    mc.format,
    mc.starts_at,
    mc.ends_at,
    mc.court_id,
    mc.court_name,
    mc.court_district,
    mc.court_note,
    mc.fee_per_person,
    mc.capacity,
    mc.ntrp_min,
    mc.ntrp_max,
    mc.confirmed_count,
    mc.active_count,
    mc.match_state,
    mc.cancel_reason,
    mc.canceled_at,
    mc.host_id = (select auth.uid()),
    mp.status,
    case
      when mc.match_state = 'CANCELED' then 'CANCELED'
      -- 끝났지만 호스트 말고 확정된 사람이 없으면 열리지 않은 매치라 취소로 봅니다.
      when mc.match_state = 'FINISHED' and mc.confirmed_count < 2 then 'CANCELED'
      when mc.match_state = 'FINISHED' then 'FINISHED'
      else 'ONGOING'
    end
  from public.match_cards mc
  left join public.match_participants mp
    on mp.match_id = mc.id and mp.user_id = (select auth.uid())
  where mc.id in (
      select own.match_id from public.match_participants own
      where own.user_id = (select auth.uid())
      union
      select hosted.id from public.matches hosted
      where hosted.host_id = (select auth.uid())
    )
    and (
      mc.host_id = (select auth.uid())
      or (mc.match_state = 'FINISHED' and mp.status = 'CONFIRMED')
      or (
        mc.match_state = 'CANCELED'
        and (
          mp.status in ('PENDING', 'PAYMENT_PENDING', 'CONFIRMED')
          or (
            mp.status = 'CANCELED'
            and (
              mc.canceled_at is null
              or mp.status_changed_at >= mc.canceled_at - interval '1 minute'
            )
          )
        )
      )
    )
  order by mc.starts_at desc
  limit 300;
$$;

comment on function public.list_my_match_history() is
  '마이 탭 지난 매치: 내가 연 매치 전부와, 내가 참가해서 끝났거나 취소된 매치. history_state는 FINISHED(완료), CANCELED(취소, 끝났지만 확정 2명 미만인 매치 포함), ONGOING(진행중, 내가 연 매치만)';

-- 2. 플레이어의 최근 매치 시각 (내 프로필·공개 프로필의 '최근 매치: 8일 전')
-- 확정 참가한 매치 가운데 취소되지 않고 끝났고, 확정 참가자가 2명 이상인 것의 시작 시각입니다.
-- 확정 참가 기록은 로그인한 사용자 누구나 볼 수 있으므로(RLS) 부른 사람의 권한으로 읽습니다.
create or replace function public.get_player_last_match_at(p_user_id uuid)
returns timestamptz
language sql
stable
security invoker
set search_path = ''
as $$
  select max(m.starts_at)
  from public.match_participants mp
  join public.matches m on m.id = mp.match_id
  where mp.user_id = p_user_id
    and mp.status = 'CONFIRMED'
    and m.status <> 'CANCELED'
    and m.ends_at <= now()
    -- 혼자 남은 매치(확정 2명 미만)는 열리지 않은 매치라 세지 않습니다.
    and (
      select count(*)
      from public.match_participants other
      where other.match_id = m.id and other.status = 'CONFIRMED'
    ) >= 2;
$$;

comment on function public.get_player_last_match_at(uuid) is
  '공개 프로필의 최근 매치 시각: 확정 참가하고 끝난(취소되지 않고 확정 2명 이상인) 매치 가운데 가장 늦은 시작 시각';

-- 3. 경기 제안 받기 켜고 끄기 (설정 MY-01-04)
-- player_profiles는 사용자가 직접 고칠 수 없으므로 본인 행의 accepts_proposals만 바꾸는 함수를 둡니다.
create or replace function public.set_accepts_proposals(p_accepts boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.current_user_id();
  v_value boolean;
begin
  update public.player_profiles
  set accepts_proposals = coalesce(p_accepts, false),
      updated_at = now()
  where user_id = v_uid
  returning accepts_proposals into v_value;

  if v_value is null then
    raise exception '프로필을 찾지 못했어요.' using errcode = 'RL004';
  end if;
  return v_value;
end;
$$;

comment on function public.set_accepts_proposals(boolean) is
  '설정 화면의 경기 제안 받기: 본인 player_profiles.accepts_proposals만 바꿉니다';

revoke execute on function public.list_my_match_history() from public, anon;
revoke execute on function public.get_player_last_match_at(uuid) from public, anon;
revoke execute on function public.set_accepts_proposals(boolean) from public, anon;
grant execute on function public.list_my_match_history() to authenticated;
grant execute on function public.get_player_last_match_at(uuid) to authenticated;
grant execute on function public.set_accepts_proposals(boolean) to authenticated;
