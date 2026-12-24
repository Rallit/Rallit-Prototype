-- 홈 배너와 종료 매치(MCH-05-00) 목록: 결과를 기록할 수 있는 끝난 매치를 돌려줍니다.
-- 끝난 지 72시간이 안 됐고, 내가 확정 참가자이며, 결과가 아직 확정되지 않은 일반·랭킹 매치입니다.
-- list_my_result_tasks와 달리 누가 이미 기록했거나 내가 본 매치도 확정될 때까지 계속 나옵니다.
-- 기록이 확정될 때까지 남은 시간이 짧은 순입니다.

create or replace function public.list_my_finished_matches()
returns table (
  match_id uuid,
  match_type text,
  format text,
  starts_at timestamptz,
  ends_at timestamptz,
  closes_at timestamptz,
  court_name text,
  fee_per_person integer,
  ntrp_min numeric,
  ntrp_max numeric,
  same_gender_only boolean,
  host_gender text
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
  select
    mc.id, mc.match_type, mc.format, mc.starts_at, mc.ends_at, mc.ends_at + interval '72 hours',
    mc.court_name, mc.fee_per_person, mc.ntrp_min, mc.ntrp_max, mc.same_gender_only, mc.host_gender
  from public.match_participants mp
  join public.match_cards mc on mc.id = mp.match_id
  left join public.match_game_states s on s.match_id = mc.id
  where mp.user_id = v_uid
    and mp.status = 'CONFIRMED'
    and mc.match_type in ('GENERAL', 'RANKING')
    and mc.status = 'OPEN'
    and mc.ends_at <= now()
    and mc.ends_at + interval '72 hours' > now()
    and mc.confirmed_count >= 2
    and s.confirmed_at is null
    and not exists (select 1 from public.match_results res where res.match_id = mc.id)
  order by mc.ends_at, mc.id;
end;
$$;

comment on function public.list_my_finished_matches() is
  '결과를 기록할 수 있는 내 끝난 매치(끝난 지 72시간 안, 확정 전). 확정까지 남은 시간이 짧은 순입니다.';

revoke execute on function public.list_my_finished_matches() from public, anon;
grant execute on function public.list_my_finished_matches() to authenticated;
