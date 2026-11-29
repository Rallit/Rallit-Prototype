-- 체험용 활동 데이터(private.create_demo_activity)가 시드 플레이어를 고를 때
-- 그날 이미 확정·입금 대기 경기가 있는 사람을 빼도록 바꿉니다.
-- 전에는 정해진 순서로 골라, 목데이터 자동 갱신이나 다른 체험용 활동으로 그날 경기가 있는
-- 시드 플레이어가 같은 날 두 경기에 나올 수 있었습니다. 이미 만든 체험용 데이터는 바꾸지 않습니다.

-- p_candidates 순서대로 보며, p_taken에 없고 p_day(서울 날짜)에 확정·입금 대기 경기가 없는
-- 첫 사람을 돌려줍니다. 없으면 null입니다.
create function private.demo_free_player(p_candidates uuid[], p_day date, p_taken uuid[])
returns uuid
language sql
stable
set search_path = ''
as $$
  select c.id
  from unnest(p_candidates) with ordinality as c(id, ord)
  where not (c.id = any (p_taken))
    and not exists (
      select 1
      from public.match_participants mp
      join public.matches m on m.id = mp.match_id
      where mp.user_id = c.id
        and mp.status in ('CONFIRMED', 'PAYMENT_PENDING')
        and m.status = 'OPEN'
        and (m.starts_at at time zone 'Asia/Seoul')::date = p_day
    )
  order by c.ord
  limit 1;
$$;

-- 한 사용자에게 체험용 활동을 만듭니다. 내용은 20261129230100의 같은 함수와 같고,
-- 경기에 넣을 시드 플레이어를 private.demo_free_player로 고르는 부분만 다릅니다.
create or replace function private.create_demo_activity(p_user_id uuid)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_me public.player_profiles;
  v_ntrp numeric;
  v_accepting uuid[];
  v_others uuid[];
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_week date := (date_trunc('week', now() at time zone 'Asia/Seoul'))::date;
  c_banpo uuid := 'c0000000-0000-4000-8000-000000000001';
  c_jangchung uuid := 'c0000000-0000-4000-8000-000000000002';
  c_mangwon uuid := 'c0000000-0000-4000-8000-000000000003';
  c_nanji uuid := 'c0000000-0000-4000-8000-000000000004';
  c_yangjae uuid := 'c0000000-0000-4000-8000-000000000005';
  c_olympic uuid := 'c0000000-0000-4000-8000-000000000006';
  v_m uuid;
  v_r uuid;
  v_start timestamptz;
  v_this_week_played boolean := false;
  v_pick uuid[] := '{}';
  v_player uuid;
  v_day date;
begin
  select * into v_me from public.player_profiles where user_id = p_user_id;
  if v_me.user_id is null then
    raise exception '프로필을 찾지 못했어요.' using errcode = 'RL004';
  end if;
  if exists (select 1 from public.demo_activity_runs d where d.user_id = p_user_id) then
    raise exception '이미 체험용 데이터를 만들었어요.' using errcode = 'RL007';
  end if;
  v_ntrp := coalesce(v_me.ntrp_value, 3.0);

  -- 실력이 비슷한 시드 플레이어부터 고릅니다. 사용자마다 조금씩 다른 사람이 나오게 섞습니다.
  select array_agg(pp.user_id order by abs(coalesce(pp.ntrp_value, 3.0) - v_ntrp) + random() * 0.6)
  into v_accepting
  from public.player_profiles pp
  join auth.users u on u.id = pp.user_id
  where u.email like '%@seed.rallit.invalid'
    and pp.onboarding_completed
    and pp.accepts_proposals
    and pp.user_id <> p_user_id;

  select array_agg(pp.user_id order by abs(coalesce(pp.ntrp_value, 3.0) - v_ntrp) + random() * 0.6)
  into v_others
  from public.player_profiles pp
  join auth.users u on u.id = pp.user_id
  where u.email like '%@seed.rallit.invalid'
    and pp.onboarding_completed
    and pp.user_id <> p_user_id
    and not (pp.user_id = any (coalesce(v_accepting[1:3], '{}')));

  if coalesce(cardinality(v_accepting), 0) < 3 or coalesce(cardinality(v_others), 0) < 19 then
    raise exception '체험용 플레이어가 아직 없어요. 관리자에게 시드 데이터를 넣어 달라고 해 주세요.'
      using errcode = 'RL004';
  end if;

  -- 경기에 넣을 시드 플레이어를 자리마다 고릅니다. 그날 다른 확정·입금 대기 경기가 있는 사람은 빼서
  -- 시드 플레이어가 같은 날 두 경기에 나오지 않게 합니다. v_pick[n]은 예전 함수의 v_others[n] 자리이고,
  -- 배열의 날짜는 그 자리 경기가 있는 날입니다(1번은 받은 제안을 보낸 사람으로, 수락하면 그날 경기가 생김).
  foreach v_day in array array[
    v_today + 3,
    v_week - 4,
    v_week - 2,
    case when v_today - 1 >= v_week then v_today - 1 else v_today end,
    v_today - 1,
    v_today - 2,
    v_today - 2,
    v_today + 2,
    v_today + 3,
    v_today + 3,
    v_today + 3,
    v_today + 4,
    v_today + 6,
    v_today - 3,
    v_today - 4,
    v_today - 5,
    v_today - 4,
    v_today - 4,
    v_today - 4
  ] loop
    v_player := private.demo_free_player(v_others, v_day, v_pick);
    if v_player is null then
      raise exception '체험용 플레이어가 부족해요. 잠시 뒤에 다시 시도해 주세요.' using errcode = 'RL004';
    end if;
    v_pick := v_pick || v_player;
  end loop;

  insert into public.demo_activity_runs (user_id) values (p_user_id);

  -- 1. 지난주 목요일 랭킹 경기: 승리 6:3 (상대 others[2]가 입력, 내가 확인)
  v_start := ((v_week - 4) + time '20:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_pick[2], 'RANKING', 'SINGLES', v_start, v_start + interval '2 hours', c_mangwon,
    12000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, paid_at, status_changed_at)
  values (v_m, v_pick[2], 'CONFIRMED', 'HOST', null, v_start - interval '3 days'),
         (v_m, p_user_id, 'CONFIRMED', 'APPLICATION', v_start - interval '2 days',
          v_start - interval '2 days');
  insert into public.match_results (match_id, submitted_by, team_a, team_b, team_a_games,
    team_b_games, winner_team, status, submitted_at, confirm_by, confirmed_at, confirmed_by)
  values (v_m, v_pick[2], array[v_pick[2]], array[p_user_id], array[3], array[6], 'B',
    'CONFIRMED', v_start + interval '3 hours', v_start + interval '51 hours',
    v_start + interval '5 hours', p_user_id)
  returning id into v_r;
  perform private.record_result_points(v_r, v_start + interval '5 hours');

  -- 2. 지난주 토요일 랭킹 경기: 패배 4:6
  v_start := ((v_week - 2) + time '07:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (p_user_id, 'RANKING', 'SINGLES', v_start, v_start + interval '2 hours', c_banpo,
    10000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, paid_at, status_changed_at)
  values (v_m, p_user_id, 'CONFIRMED', 'HOST', null, v_start - interval '4 days'),
         (v_m, v_pick[3], 'CONFIRMED', 'APPLICATION', v_start - interval '3 days',
          v_start - interval '3 days');
  insert into public.match_results (match_id, submitted_by, team_a, team_b, team_a_games,
    team_b_games, winner_team, status, submitted_at, confirm_by, confirmed_at, confirmed_by)
  values (v_m, p_user_id, array[p_user_id], array[v_pick[3]], array[4], array[6], 'B',
    'CONFIRMED', v_start + interval '3 hours', v_start + interval '51 hours',
    v_start + interval '6 hours', v_pick[3])
  returning id into v_r;
  perform private.record_result_points(v_r, v_start + interval '6 hours');

  -- 3. 이번 주 랭킹 경기: 승리 6:2. 어제가 이번 주면 어제 19시, 오늘이 월요일이면 오늘 아침(지났을 때만)
  if v_today - 1 >= v_week then
    v_start := ((v_today - 1) + time '19:00') at time zone 'Asia/Seoul';
  else
    v_start := (v_today + time '07:00') at time zone 'Asia/Seoul';
  end if;
  if v_start + interval '3 hours' <= now() then
    insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
      fee_per_person, capacity, ntrp_min, ntrp_max)
    values (v_pick[4], 'RANKING', 'SINGLES', v_start, v_start + interval '2 hours', c_nanji,
      12000, 2, v_ntrp, v_ntrp)
    returning id into v_m;
    insert into public.match_participants (match_id, user_id, status, source, paid_at, status_changed_at)
    values (v_m, v_pick[4], 'CONFIRMED', 'HOST', null, v_start - interval '3 days'),
           (v_m, p_user_id, 'CONFIRMED', 'PROPOSAL', v_start - interval '2 days',
            v_start - interval '2 days');
    insert into public.match_results (match_id, submitted_by, team_a, team_b, team_a_games,
      team_b_games, winner_team, status, submitted_at, confirm_by, confirmed_at, confirmed_by)
    values (v_m, p_user_id, array[p_user_id], array[v_pick[4]], array[6], array[2], 'A',
      'CONFIRMED', v_start + interval '2 hours 20 minutes', v_start + interval '50 hours',
      v_start + interval '2 hours 50 minutes', v_pick[4])
    returning id into v_r;
    perform private.record_result_points(v_r, v_start + interval '2 hours 50 minutes');
    v_this_week_played := true;
  end if;

  -- 4. 결과 입력이 필요한 경기: 어제 10시 랭킹 단식(결과 없음, 3일 안)
  v_start := ((v_today - 1) + time '10:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_pick[5], 'RANKING', 'SINGLES', v_start, v_start + interval '2 hours', c_mangwon,
    12000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, paid_at, status_changed_at)
  values (v_m, v_pick[5], 'CONFIRMED', 'HOST', null, v_start - interval '3 days'),
         (v_m, p_user_id, 'CONFIRMED', 'APPLICATION', v_start - interval '2 days',
          v_start - interval '2 days');

  -- 5. 내가 확인할 결과: 그저께 19시 랭킹 단식, 상대가 6:4로 입력(47시간 남음)
  v_start := ((v_today - 2) + time '19:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_pick[6], 'RANKING', 'SINGLES', v_start, v_start + interval '2 hours', c_mangwon,
    12000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, paid_at, status_changed_at)
  values (v_m, v_pick[6], 'CONFIRMED', 'HOST', null, v_start - interval '3 days'),
         (v_m, p_user_id, 'CONFIRMED', 'APPLICATION', v_start - interval '2 days',
          v_start - interval '2 days');
  insert into public.match_results (match_id, submitted_by, team_a, team_b, team_a_games,
    team_b_games, winner_team, status, submitted_at, confirm_by)
  values (v_m, v_pick[6], array[v_pick[6]], array[p_user_id], array[6], array[4], 'A',
    'PENDING_CONFIRMATION', now() - interval '1 hour', now() + interval '47 hours');

  -- 6. 결과 수정 요청: 그저께 10시 랭킹 단식, 내가 6:4 승리로 입력했는데 상대가 4:6으로 수정 요청
  v_start := ((v_today - 2) + time '10:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (p_user_id, 'RANKING', 'SINGLES', v_start, v_start + interval '2 hours', c_mangwon,
    12000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, paid_at, status_changed_at)
  values (v_m, p_user_id, 'CONFIRMED', 'HOST', null, v_start - interval '3 days'),
         (v_m, v_pick[7], 'CONFIRMED', 'APPLICATION', v_start - interval '2 days',
          v_start - interval '2 days');
  insert into public.match_results (match_id, submitted_by, team_a, team_b, team_a_games,
    team_b_games, winner_team, status, submitted_at, confirm_by)
  values (v_m, p_user_id, array[p_user_id], array[v_pick[7]], array[6], array[4], 'A',
    'DISPUTED', now() - interval '3 hours', now() + interval '45 hours')
  returning id into v_r;
  insert into public.match_result_disputes (result_id, raised_by, respondent_id, reason, detail,
    proposed_team_a_games, proposed_team_b_games, proposed_winner_team, status, respond_by,
    created_at)
  values (v_r, v_pick[7], p_user_id, 'SCORE_MISMATCH', '제가 6게임, 상대가 4게임 땄어요',
    array[4], array[6], 'B', 'AWAITING_SUBMITTER', now() + interval '47 hours',
    now() - interval '1 hour');

  -- 7. 끝난 일반 복식(4일 전 13시): 최근 함께 친 사람과 참여 기록
  v_start := ((v_today - 4) + time '13:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_pick[17], 'GENERAL', 'DOUBLES', v_start, v_start + interval '2 hours', c_olympic,
    8000, 4, v_ntrp - 0.5, v_ntrp + 0.5)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, paid_at, status_changed_at)
  values (v_m, v_pick[17], 'CONFIRMED', 'HOST', null, v_start - interval '5 days'),
         (v_m, v_pick[18], 'CONFIRMED', 'APPLICATION', v_start - interval '4 days',
          v_start - interval '4 days'),
         (v_m, v_pick[19], 'CONFIRMED', 'APPLICATION', v_start - interval '4 days',
          v_start - interval '4 days'),
         (v_m, p_user_id, 'CONFIRMED', 'APPLICATION', v_start - interval '3 days',
          v_start - interval '3 days');

  -- 8. 입금 대기: 모레 10시 랭킹 단식(반포)
  v_start := ((v_today + 2) + time '10:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_pick[8], 'RANKING', 'SINGLES', v_start, v_start + interval '2 hours', c_banpo,
    10000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, payment_due_at,
    status_changed_at)
  values (v_m, v_pick[8], 'CONFIRMED', 'HOST', null, now() - interval '2 days'),
         (v_m, p_user_id, 'PAYMENT_PENDING', 'APPLICATION',
          least(now() + interval '24 hours', v_start - interval '1 hour'), now() - interval '1 hour');

  -- 9. 수락 대기 1: 3일 뒤 10~12시 일반 복식(장충, 3/4). 받은 제안과 시간이 겹칩니다.
  v_start := ((v_today + 3) + time '10:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_pick[9], 'GENERAL', 'DOUBLES', v_start, v_start + interval '2 hours', c_jangchung,
    12000, 4, 2.5, null)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, paid_at, status_changed_at)
  values (v_m, v_pick[9], 'CONFIRMED', 'HOST', null, now() - interval '3 days'),
         (v_m, v_pick[10], 'CONFIRMED', 'APPLICATION', now() - interval '2 days',
          now() - interval '2 days'),
         (v_m, v_pick[11], 'CONFIRMED', 'APPLICATION', now() - interval '2 days',
          now() - interval '2 days'),
         (v_m, p_user_id, 'PENDING', 'APPLICATION', null, now() - interval '5 hours');

  -- 10. 수락 대기 2: 4일 뒤 19시 일반 단식(망원, 1/2)
  v_start := ((v_today + 4) + time '19:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_pick[12], 'GENERAL', 'SINGLES', v_start, v_start + interval '2 hours', c_mangwon,
    10000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, status_changed_at)
  values (v_m, v_pick[12], 'CONFIRMED', 'HOST', now() - interval '2 days'),
         (v_m, p_user_id, 'PENDING', 'APPLICATION', now() - interval '3 hours');

  -- 11. 확정된 다가오는 경기: 6일 뒤 20시 일반 단식(양재, 2/2)
  v_start := ((v_today + 6) + time '20:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_pick[13], 'GENERAL', 'SINGLES', v_start, v_start + interval '2 hours', c_yangjae,
    10000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, paid_at, status_changed_at)
  values (v_m, v_pick[13], 'CONFIRMED', 'HOST', null, now() - interval '2 days'),
         (v_m, p_user_id, 'CONFIRMED', 'APPLICATION', now() - interval '1 day',
          now() - interval '1 day');

  -- 12. 끝난 신청(7일 동안 보임): 거절됨(3일 전 경기), 만료(4일 전 경기), 취소함(5일 전 경기)
  v_start := ((v_today - 3) + time '20:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_pick[14], 'GENERAL', 'SINGLES', v_start, v_start + interval '2 hours', c_yangjae,
    10000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, status_changed_at)
  values (v_m, v_pick[14], 'CONFIRMED', 'HOST', v_start - interval '4 days'),
         (v_m, p_user_id, 'REJECTED', 'APPLICATION', v_start - interval '1 day');

  v_start := ((v_today - 4) + time '19:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_pick[15], 'GENERAL', 'SINGLES', v_start, v_start + interval '2 hours', c_mangwon,
    10000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, status_changed_at)
  values (v_m, v_pick[15], 'CONFIRMED', 'HOST', v_start - interval '4 days'),
         (v_m, p_user_id, 'EXPIRED', 'APPLICATION', v_start);

  v_start := ((v_today - 5) + time '09:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_pick[16], 'GENERAL', 'SINGLES', v_start, v_start + interval '2 hours', c_banpo,
    10000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  insert into public.match_participants (match_id, user_id, status, source, status_changed_at)
  values (v_m, v_pick[16], 'CONFIRMED', 'HOST', v_start - interval '4 days'),
         (v_m, p_user_id, 'CANCELED', 'APPLICATION', v_start - interval '6 hours');

  -- 13. 받은 제안: others[1]이 3일 뒤 10~12시 랭킹 단식을 새로 입력해 제안(반포, 10,000원)
  v_start := ((v_today + 3) + time '10:00') at time zone 'Asia/Seoul';
  insert into public.match_proposals (sender_id, receiver_id, mode, match_type, format,
    starts_at, ends_at, court_id, court_note, fee_per_person, ntrp_min, ntrp_max, message,
    respond_by, created_at)
  select v_pick[1], p_user_id, 'NEW_MATCH', 'RANKING', 'SINGLES', v_start,
    v_start + interval '2 hours', c_banpo, '3번 코트', 10000,
    least(pp.ntrp_value, v_ntrp), greatest(pp.ntrp_value, v_ntrp), '캔볼 포함입니다',
    least(now() + interval '23 hours', v_start - interval '1 hour'), now() - interval '1 hour'
  from public.player_profiles pp where pp.user_id = v_pick[1];

  -- 14. 보낸 제안 3: 응답 대기, 거절됨, 기한 만료
  v_start := ((v_today + 5) + time '19:00') at time zone 'Asia/Seoul';
  insert into public.match_proposals (sender_id, receiver_id, mode, match_type, format,
    starts_at, ends_at, court_id, fee_per_person, ntrp_min, ntrp_max, message, respond_by,
    created_at)
  values (p_user_id, v_accepting[1], 'NEW_MATCH', 'GENERAL', 'SINGLES', v_start,
    v_start + interval '2 hours', c_mangwon, 10000, v_ntrp, v_ntrp, '시간 맞으면 같이 쳐요',
    now() + interval '22 hours', now() - interval '2 hours');

  v_start := ((v_today + 1) + time '10:00') at time zone 'Asia/Seoul';
  insert into public.match_proposals (sender_id, receiver_id, mode, match_type, format,
    starts_at, ends_at, court_id, fee_per_person, ntrp_min, ntrp_max, message, status,
    respond_by, responded_at, created_at)
  values (p_user_id, v_accepting[2], 'NEW_MATCH', 'GENERAL', 'SINGLES', v_start,
    v_start + interval '2 hours', c_banpo, 10000, v_ntrp, v_ntrp, '가볍게 한 게임 해요',
    'REJECTED', now() - interval '1 day', now() - interval '30 hours', now() - interval '2 days');

  v_start := ((v_today - 1) + time '20:00') at time zone 'Asia/Seoul';
  insert into public.match_proposals (sender_id, receiver_id, mode, match_type, format,
    starts_at, ends_at, court_id, fee_per_person, ntrp_min, ntrp_max, message, status,
    respond_by, responded_at, created_at)
  values (p_user_id, v_accepting[3], 'NEW_MATCH', 'RALLY', 'RALLY', v_start,
    v_start + interval '2 hours', c_nanji, 8000, v_ntrp, v_ntrp, '랠리 연습 같이 해요',
    'EXPIRED', now() - interval '2 days', now() - interval '2 days', now() - interval '3 days');

  -- 끝난 일반 매치의 참여 기록을 바로 남깁니다.
  perform private.settle_due_items();

  return jsonb_build_object(
    'received_proposals', 1,
    'sent_proposals', 3,
    'this_week_ranking_match', v_this_week_played,
    'result_input', 1,
    'result_confirm', 1,
    'result_correction', 1,
    'payment_pending', 1,
    'pending_applications', 2
  );
end;
$$;

-- private 함수는 아무에게도 실행 권한을 주지 않습니다.
revoke execute on function private.demo_free_player(uuid[], date, uuid[]) from public, anon, authenticated;
revoke execute on function private.create_demo_activity(uuid) from public, anon, authenticated;
