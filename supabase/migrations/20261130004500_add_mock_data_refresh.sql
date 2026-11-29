-- 플레이어 탭 목데이터 자동 갱신입니다.
-- 실제 사용자 없이도 화면(이번 주·이번 달 랭킹, 최근 경기, 열린 매치)이 계속 채워지도록
-- 매시간 시드 플레이어(5eed0000-...)끼리의 지난 경기와 앞으로 2주 매치를 만듭니다.
-- 실제 사용자(테스터)의 데이터는 건드리지 않고, 시드 플레이어가 없으면 아무것도 하지 않습니다.
--
-- 일정은 날짜와 경기 번호로 정해지는 값(md5 기반 결정적 난수)이라 몇 번을 실행해도 같은 경기가 나오고,
-- 경기마다 고정 id로 중복을 막습니다. 끝난 지 30분이 지난 경기만 결과와 함께 넣습니다.
-- 함수는 private 스키마에 두고 실행 권한을 주지 않습니다(pg_cron 작업과 SQL Editor에서만 실행).
-- 끄는 방법: select cron.unschedule('rallit-refresh-mock-data');

-- Supabase Cron(pg_cron). Supabase 문서의 설치 방법과 같습니다.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

-- 0 이상 1 미만의 결정적 난수. 같은 키는 늘 같은 값입니다.
create function private.seed_rand(p_key text)
returns double precision
language sql
immutable
set search_path = ''
as $$
  select ('x' || substr(md5(p_key), 1, 12))::bit(48)::bigint::double precision
    / 281474976710656.0;
$$;

-- 시드 플레이어를 경기에 나오는 정도(1~5)만큼 반복한 목록. 시드 SQL의 플레이어 순서와 같습니다.
-- 아직 시드를 넣지 않았으면 빈 목록입니다.
create function private.seed_player_pool()
returns uuid[]
language sql
stable
set search_path = ''
as $$
  select coalesce(array_agg(pp.user_id order by w.n, g), '{}')
  from unnest(array[
    5, 5, 4, 4, 4, 3, 3, 3, 3, 5, 2, 4, 4, 3, 3, 2, 4, 2, 3, 3,
    3, 1, 4, 2, 3, 3, 2, 3, 2, 4, 2, 3, 2, 2, 3, 1, 2, 1, 2, 1
  ]) with ordinality as w(weight, n)
  cross join lateral generate_series(1, w.weight) as g
  join public.player_profiles pp
    on pp.user_id = ('5eed0000-0000-4000-8000-' || lpad(w.n::text, 12, '0'))::uuid;
$$;

-- 하루치 지난 경기와 결과를 만듭니다. 하루 6~9경기(07~21시), 한 사람은 하루에 한 경기만 합니다.
-- 랭킹 단식이 가장 많고 랭킹 복식, 일반 복식·단식, 랠리를 섞습니다.
-- 랭킹 매치는 확정된 결과를 넣고 private.record_result_points로 포인트를 남기고,
-- 일반·랠리 매치의 참여 기록은 private.settle_due_items가 남깁니다.
-- p_now는 '지금'입니다(시험할 때만 바꿉니다). 새로 넣은 경기 수를 돌려줍니다.
create function private.seed_fill_past(p_day date, p_now timestamptz default now())
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_pool uuid[] := private.seed_player_pool();
  v_courts uuid[];
  v_n integer;
  v_hours integer[];
  v_used uuid[];
  v_key text;
  k integer;
  i integer;
  v_try integer;
  v_start timestamptz;
  v_roll double precision;
  v_type text;
  v_format text;
  v_cap integer;
  v_host uuid;
  v_host_ntrp numeric;
  v_others uuid[];
  v_all uuid[];
  v_match uuid;
  v_court uuid;
  v_team1 uuid[];
  v_team2 uuid[];
  v_p1 double precision;
  v_team1_won boolean;
  v_retired boolean;
  v_sets integer;
  v_win integer;
  v_lose integer;
  v_w integer[];
  v_l integer[];
  v_submit_team1 boolean;
  v_submitted timestamptz;
  v_confirmed timestamptz;
  v_auto boolean;
  v_result uuid;
  v_inserted integer := 0;
begin
  if cardinality(v_pool) < 10 then
    return 0;
  end if;
  select array_agg(c.id order by c.id) into v_courts from public.courts c;

  v_n := 6 + floor(private.seed_rand(format('past:%s:n', p_day)) * 4)::integer;
  select array_agg(x.h order by x.h, x.g) into v_hours
  from (
    select
      g,
      (array[7, 9, 10, 13, 15, 19, 20, 21])[
        1 + floor(private.seed_rand(format('past:%s:hour:%s', p_day, g)) * 8)::integer
      ] as h
    from generate_series(1, v_n) as g
  ) x;

  for k in 1..v_n loop
    -- 경기 하나 단위로 중복을 막습니다(예전 시드와 같은 id 규칙).
    v_match := md5('rallit-seed:past:' || p_day || ':' || k)::uuid;
    continue when exists (select 1 from public.matches m where m.id = v_match);
    v_start := (p_day + make_time(v_hours[k], 0, 0)) at time zone 'Asia/Seoul';
    continue when v_start + interval '2 hours' > p_now - interval '30 minutes';
    v_key := format('past:%s:%s', p_day, k);

    -- 그날 이미 경기가 있는 사람(체험용 데이터 포함)은 빼고 고릅니다.
    select coalesce(array_agg(distinct mp.user_id), '{}') into v_used
    from public.match_participants mp
    join public.matches m on m.id = mp.match_id
    where (m.starts_at at time zone 'Asia/Seoul')::date = p_day
      and mp.status in ('PENDING', 'PAYMENT_PENDING', 'CONFIRMED');

    v_roll := private.seed_rand(v_key || ':type');
    if v_roll < 0.68 then
      v_type := 'RANKING'; v_format := 'SINGLES';
    elsif v_roll < 0.80 then
      v_type := 'RANKING'; v_format := 'DOUBLES';
    elsif v_roll < 0.88 then
      v_type := 'GENERAL'; v_format := 'DOUBLES';
    elsif v_roll < 0.94 then
      v_type := 'GENERAL'; v_format := 'SINGLES';
    else
      v_type := 'RALLY'; v_format := 'RALLY';
    end if;
    v_cap := private.capacity_for(v_format);

    v_host := null;
    for v_try in 1..30 loop
      v_host := v_pool[
        1 + floor(private.seed_rand(v_key || ':host:' || v_try) * cardinality(v_pool))::integer
      ];
      exit when not (v_host = any (v_used));
      v_host := null;
    end loop;
    continue when v_host is null;

    select coalesce(pp.ntrp_value, 3.0) into v_host_ntrp
    from public.player_profiles pp where pp.user_id = v_host;

    -- 실력이 비슷한(NTRP 0.5 차이 이내) 상대를 먼저 찾고, 없으면 1.0 차이까지 넓힙니다.
    select array_agg(x.user_id order by x.ord) into v_others
    from (
      select pp.user_id, md5(v_key || pp.user_id) as ord
      from public.player_profiles pp
      where pp.user_id::text like '5eed0000-%'
        and pp.user_id <> v_host
        and not (pp.user_id = any (v_used))
        and abs(coalesce(pp.ntrp_value, 3.0) - v_host_ntrp) <= 0.5
      order by ord
      limit v_cap - 1
    ) x;
    if coalesce(cardinality(v_others), 0) < v_cap - 1 then
      select array_agg(x.user_id order by x.ord) into v_others
      from (
        select pp.user_id, md5(v_key || pp.user_id) as ord
        from public.player_profiles pp
        where pp.user_id::text like '5eed0000-%'
          and pp.user_id <> v_host
          and not (pp.user_id = any (v_used))
          and abs(coalesce(pp.ntrp_value, 3.0) - v_host_ntrp) <= 1.0
        order by ord
        limit v_cap - 1
      ) x;
    end if;
    continue when coalesce(cardinality(v_others), 0) < v_cap - 1;
    v_all := array[v_host] || v_others;

    -- 호스트의 활동 지역 코트를 고르고, 없으면 아무 코트나 고릅니다.
    v_court := null;
    select c.id into v_court
    from public.courts c
    join public.player_profiles pp on pp.user_id = v_host
    where c.district = any (pp.activity_districts)
    order by md5(v_key || c.id)
    limit 1;
    if v_court is null then
      v_court := v_courts[
        1 + floor(private.seed_rand(v_key || ':court') * cardinality(v_courts))::integer
      ];
    end if;

    insert into public.matches (
      id, host_id, match_type, format, starts_at, ends_at, court_id, fee_per_person,
      capacity, ntrp_min, ntrp_max, created_at
    )
    select
      v_match, v_host, v_type, v_format, v_start, v_start + interval '2 hours', v_court,
      (8 + floor(private.seed_rand(v_key || ':fee') * 7)::integer) * 1000, v_cap,
      min(coalesce(pp.ntrp_value, 3.0)), max(coalesce(pp.ntrp_value, 3.0)),
      v_start - interval '6 days'
    from public.player_profiles pp
    where pp.user_id = any (v_all)
    on conflict (id) do nothing;
    continue when not found;

    insert into public.match_participants (
      match_id, user_id, status, source, paid_at, status_changed_at, created_at
    )
    select
      v_match, u, 'CONFIRMED',
      case when u = v_host then 'HOST' else 'APPLICATION' end,
      case when u = v_host then null else v_start - interval '3 days' end,
      v_start - interval '3 days',
      v_start - interval '5 days'
    from unnest(v_all) as t(u);
    v_inserted := v_inserted + 1;

    continue when v_type <> 'RANKING';

    if v_format = 'SINGLES' then
      v_team1 := array[v_host];
      v_team2 := v_others;
    else
      v_team1 := array[v_host, v_others[1]];
      v_team2 := v_others[2:3];
    end if;

    -- NTRP가 높은 팀이 이길 확률을 조금 높입니다(15~85%).
    select 0.5 + (t1.a - t2.a) * 0.5 into v_p1
    from
      (select avg(coalesce(pp.ntrp_value, 3.0)) as a
        from public.player_profiles pp where pp.user_id = any (v_team1)) t1,
      (select avg(coalesce(pp.ntrp_value, 3.0)) as a
        from public.player_profiles pp where pp.user_id = any (v_team2)) t2;
    v_p1 := greatest(0.15, least(0.85, v_p1));
    v_team1_won := private.seed_rand(v_key || ':win') < v_p1;
    v_retired := private.seed_rand(v_key || ':retired') < 0.03;
    v_sets := case
      when v_retired then 1
      when private.seed_rand(v_key || ':sets') < 0.8 then 1
      else 2
    end;

    v_w := '{}';
    v_l := '{}';
    for i in 1..v_sets loop
      if v_retired then
        v_win := 2 + floor(private.seed_rand(v_key || ':set:' || i || ':win') * 3)::integer;
        v_lose := floor(private.seed_rand(v_key || ':set:' || i || ':lose') * v_win)::integer;
      else
        v_roll := private.seed_rand(v_key || ':set:' || i);
        if v_roll < 0.08 then
          v_win := 7; v_lose := 6;
        elsif v_roll < 0.22 then
          v_win := 7; v_lose := 5;
        else
          v_win := 6;
          v_lose := floor(private.seed_rand(v_key || ':set:' || i || ':lose') * 5)::integer;
        end if;
      end if;
      v_w := v_w || v_win;
      v_l := v_l || v_lose;
    end loop;

    v_submit_team1 := private.seed_rand(v_key || ':submit') < 0.5;
    v_submitted := least(
      v_start + interval '2 hours'
        + make_interval(mins => 20 + floor(private.seed_rand(v_key || ':submitted') * 160)::integer),
      p_now - interval '2 minutes'
    );
    v_auto := private.seed_rand(v_key || ':auto') < 0.1;
    v_confirmed := case
      when v_auto then v_submitted + interval '48 hours'
      else v_submitted
        + make_interval(hours => 1 + floor(private.seed_rand(v_key || ':confirm') * 10)::integer)
    end;
    if v_confirmed > p_now then
      -- 아직 기한 전이면 상대가 방금 확인한 것으로 둡니다.
      v_confirmed := greatest(v_submitted, p_now - interval '1 minute');
      v_auto := false;
    end if;

    -- A팀은 결과를 입력한 사람의 팀입니다.
    insert into public.match_results (
      match_id, submitted_by, team_a, team_b, team_a_games, team_b_games, winner_team,
      is_retired, status, submitted_at, confirm_by, confirmed_at, confirmed_by, auto_confirmed
    )
    values (
      v_match,
      case when v_submit_team1 then v_team1[1] else v_team2[1] end,
      case when v_submit_team1 then v_team1 else v_team2 end,
      case when v_submit_team1 then v_team2 else v_team1 end,
      case when v_submit_team1 = v_team1_won then v_w else v_l end,
      case when v_submit_team1 = v_team1_won then v_l else v_w end,
      case when v_submit_team1 = v_team1_won then 'A' else 'B' end,
      v_retired,
      'CONFIRMED',
      v_submitted,
      v_submitted + interval '48 hours',
      v_confirmed,
      case when v_auto then null when v_submit_team1 then v_team2[1] else v_team1[1] end,
      v_auto
    )
    returning id into v_result;

    perform private.record_result_points(v_result, v_confirmed);
  end loop;

  return v_inserted;
end;
$$;

-- 오늘부터 2주의 열린 매치를 채웁니다. 하루 3~5매치, 시작이 3시간보다 많이 남은 것만 넣습니다.
-- 랭킹 단식은 대부분 호스트만 있는 모집중(1/2), 복식은 1~4명이 모인 상태이고,
-- 일부 매치에는 수락 대기 신청 1건을 넣습니다. 새로 넣은 매치 수를 돌려줍니다.
create function private.seed_fill_upcoming(p_now timestamptz default now())
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_pool uuid[] := private.seed_player_pool();
  v_courts uuid[];
  v_today date := (p_now at time zone 'Asia/Seoul')::date;
  d date;
  k integer;
  v_try integer;
  v_n integer;
  v_hours integer[];
  v_used uuid[];
  v_key text;
  v_start timestamptz;
  v_roll double precision;
  v_type text;
  v_format text;
  v_cap integer;
  v_extra integer;
  v_host uuid;
  v_host_ntrp numeric;
  v_others uuid[];
  v_pending uuid;
  v_match uuid;
  v_court uuid;
  v_ntrp_min numeric;
  v_ntrp_max numeric;
  v_inserted integer := 0;
begin
  if cardinality(v_pool) < 10 then
    return 0;
  end if;
  select array_agg(c.id order by c.id) into v_courts from public.courts c;

  for d in select g::date from generate_series(v_today, v_today + 13, interval '1 day') g loop
    v_n := 3 + floor(private.seed_rand(format('upcoming:%s:n', d)) * 3)::integer;
    select array_agg(x.h order by x.h, x.g) into v_hours
    from (
      select
        g,
        (array[7, 9, 10, 13, 15, 19, 20, 21])[
          1 + floor(private.seed_rand(format('upcoming:%s:hour:%s', d, g)) * 8)::integer
        ] as h
      from generate_series(1, v_n) as g
    ) x;

    for k in 1..v_n loop
      v_match := md5('rallit-seed:upcoming:' || d || ':' || k)::uuid;
      continue when exists (select 1 from public.matches m where m.id = v_match);
      v_start := (d + make_time(v_hours[k], 0, 0)) at time zone 'Asia/Seoul';
      continue when v_start < p_now + interval '3 hours';
      v_key := format('upcoming:%s:%s', d, k);

      select coalesce(array_agg(distinct mp.user_id), '{}') into v_used
      from public.match_participants mp
      join public.matches m on m.id = mp.match_id
      where (m.starts_at at time zone 'Asia/Seoul')::date = d
        and mp.status in ('PENDING', 'PAYMENT_PENDING', 'CONFIRMED');

      v_roll := private.seed_rand(v_key || ':type');
      if v_roll < 0.45 then
        v_type := 'RANKING'; v_format := 'SINGLES';
      elsif v_roll < 0.60 then
        v_type := 'RANKING'; v_format := 'DOUBLES';
      elsif v_roll < 0.85 then
        v_type := 'GENERAL'; v_format := 'DOUBLES';
      elsif v_roll < 0.95 then
        v_type := 'GENERAL'; v_format := 'SINGLES';
      else
        v_type := 'RALLY'; v_format := 'RALLY';
      end if;
      v_cap := private.capacity_for(v_format);
      v_extra := case
        when v_cap = 2 then
          case when private.seed_rand(v_key || ':extra') < 0.3 then 1 else 0 end
        else floor(private.seed_rand(v_key || ':extra') * 4)::integer
      end;

      v_host := null;
      for v_try in 1..30 loop
        v_host := v_pool[
          1 + floor(private.seed_rand(v_key || ':host:' || v_try) * cardinality(v_pool))::integer
        ];
        exit when not (v_host = any (v_used));
        v_host := null;
      end loop;
      continue when v_host is null;

      select coalesce(pp.ntrp_value, 3.0) into v_host_ntrp
      from public.player_profiles pp where pp.user_id = v_host;

      select coalesce(array_agg(x.user_id order by x.ord), '{}') into v_others
      from (
        select pp.user_id, md5(v_key || pp.user_id) as ord
        from public.player_profiles pp
        where pp.user_id::text like '5eed0000-%'
          and pp.user_id <> v_host
          and not (pp.user_id = any (v_used))
          and abs(coalesce(pp.ntrp_value, 3.0) - v_host_ntrp) <= 0.5
        order by ord
        limit v_extra
      ) x;

      v_pending := null;
      if 1 + cardinality(v_others) < v_cap and private.seed_rand(v_key || ':pending') < 0.35 then
        select pp.user_id into v_pending
        from public.player_profiles pp
        where pp.user_id::text like '5eed0000-%'
          and pp.user_id <> v_host
          and not (pp.user_id = any (v_used || v_others))
          and abs(coalesce(pp.ntrp_value, 3.0) - v_host_ntrp) <= 0.5
        order by md5(v_key || ':pending:' || pp.user_id)
        limit 1;
      end if;

      v_court := null;
      select c.id into v_court
      from public.courts c
      join public.player_profiles pp on pp.user_id = v_host
      where c.district = any (pp.activity_districts)
      order by md5(v_key || c.id)
      limit 1;
      if v_court is null then
        v_court := v_courts[
          1 + floor(private.seed_rand(v_key || ':court') * cardinality(v_courts))::integer
        ];
      end if;

      if v_cap = 2 then
        if private.seed_rand(v_key || ':ntrp') < 0.6 then
          v_ntrp_min := v_host_ntrp;
          v_ntrp_max := v_host_ntrp;
        else
          v_ntrp_min := greatest(v_host_ntrp - 0.5, 1.0);
          v_ntrp_max := v_host_ntrp + 0.5;
        end if;
      else
        v_ntrp_min := greatest(v_host_ntrp - 0.5, 1.0);
        v_ntrp_max := case
          when private.seed_rand(v_key || ':ntrp') < 0.5 then null
          else v_host_ntrp + 0.5
        end;
      end if;

      insert into public.matches (
        id, host_id, match_type, format, starts_at, ends_at, court_id, fee_per_person,
        capacity, ntrp_min, ntrp_max, created_at
      )
      values (
        v_match, v_host, v_type, v_format, v_start, v_start + interval '2 hours', v_court,
        (8 + floor(private.seed_rand(v_key || ':fee') * 7)::integer) * 1000, v_cap,
        v_ntrp_min, v_ntrp_max,
        p_now - make_interval(hours => 6 + floor(private.seed_rand(v_key || ':created') * 96)::integer)
      )
      on conflict (id) do nothing;
      continue when not found;

      insert into public.match_participants (
        match_id, user_id, status, source, paid_at, status_changed_at
      )
      values (v_match, v_host, 'CONFIRMED', 'HOST', null, p_now - interval '3 days');

      insert into public.match_participants (
        match_id, user_id, status, source, paid_at, status_changed_at
      )
      select v_match, u, 'CONFIRMED', 'APPLICATION', p_now - interval '1 day', p_now - interval '1 day'
      from unnest(v_others) as t(u);

      if v_pending is not null then
        insert into public.match_participants (match_id, user_id, status, source, status_changed_at)
        values (v_match, v_pending, 'PENDING', 'APPLICATION', p_now - interval '5 hours');
      end if;
      v_inserted := v_inserted + 1;
    end loop;
  end loop;

  return v_inserted;
end;
$$;

-- 매시간 pg_cron이 부르는 함수: 최근 3일의 지난 경기(늦은 저녁 경기와 cron이 쉬었던 시간까지),
-- 앞으로 2주 매치를 채우고, 기한이 지난 제안·신청·결과를 정리합니다.
create function private.refresh_mock_data(p_now timestamptz default now())
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_today date := (p_now at time zone 'Asia/Seoul')::date;
  v_past integer := 0;
  v_upcoming integer;
  d date;
begin
  for d in select g::date from generate_series(v_today - 2, v_today, interval '1 day') g loop
    v_past := v_past + private.seed_fill_past(d, p_now);
  end loop;
  v_upcoming := private.seed_fill_upcoming(p_now);
  perform private.settle_due_items();
  return jsonb_build_object('past_matches', v_past, 'upcoming_matches', v_upcoming);
end;
$$;

revoke execute on all functions in schema private from public, anon, authenticated;

-- 매시 5분(UTC 기준 매시간)에 실행합니다. 같은 이름의 작업이 있으면 바꿔서 하나만 남깁니다.
select cron.schedule(
  'rallit-refresh-mock-data',
  '5 * * * *',
  'select private.refresh_mock_data()'
);
