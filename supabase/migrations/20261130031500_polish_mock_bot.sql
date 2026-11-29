-- 시드 플레이어 봇 다듬기입니다. 함수와 표시 열, 봇 기록용 private 테이블만 더하고
-- 기존 데이터는 지우거나 바꾸지 않습니다(기존 체험용 행의 표시는 관리자가 백필 SQL로 채움).
--
-- 1. 체험용 데이터를 행 단위로 구분: 봇이 보는 다섯 테이블에 is_demo를 더합니다. 새 행은 false,
--    create_demo_activity가 만든 행은 true, 이 migration 전의 행은 null(옛 행)입니다.
--    봇은 is_demo가 true인 행을 건너뛰고, null인 옛 행은 지금까지처럼 private.made_by_demo로 거릅니다.
-- 2. 예상치 못한 오류는 상태를 바꾸지 않고 private.bot_failures에 남깁니다. 알려진 상태 충돌만 대체 처리합니다.
-- 3. 처리할 수 없는 후보 빼기: 시드 1명 복식은 결과 입력 후보에서 빼고, 제안을 보내지 못한 사용자는
--    그날 다시 시도하지 않습니다(private.bot_offer_skips).
-- 4. 봇 제안 대상은 private.is_seed만으로 거릅니다(이메일이 없는 사용자도 대상).
-- 5. 봇 제안은 단식·랠리만 보냅니다.
-- 6. 신청 반응은 경기 4시간 전까지, 입금 기한까지 2시간이 안 남으면 거절합니다.
-- 7. 봇 제안 코트는 사용자 활동 지역에서만 고르고, 없으면 그날 건너뜁니다.
-- 8. 시드 판별을 private.is_seed로 통일합니다(자동 갱신, 체험용 데이터).

-- ===========================================================================
-- 1. 체험용 행 표시
-- 기존 행은 null로 두고(옛 행), 새 행의 기본값만 false로 합니다.
-- ===========================================================================

alter table public.matches add column is_demo boolean;
alter table public.matches alter column is_demo set default false;
alter table public.match_participants add column is_demo boolean;
alter table public.match_participants alter column is_demo set default false;
alter table public.match_proposals add column is_demo boolean;
alter table public.match_proposals alter column is_demo set default false;
alter table public.match_results add column is_demo boolean;
alter table public.match_results alter column is_demo set default false;
alter table public.match_result_disputes add column is_demo boolean;
alter table public.match_result_disputes alter column is_demo set default false;

comment on column public.matches.is_demo is '체험용 활동 데이터로 만든 행이면 true, null은 이 열이 생기기 전의 행. 화면에는 쓰지 않습니다.';
comment on column public.match_participants.is_demo is '체험용 활동 데이터로 만든 행이면 true, null은 이 열이 생기기 전의 행. 화면에는 쓰지 않습니다.';
comment on column public.match_proposals.is_demo is '체험용 활동 데이터로 만든 행이면 true, null은 이 열이 생기기 전의 행. 화면에는 쓰지 않습니다.';
comment on column public.match_results.is_demo is '체험용 활동 데이터로 만든 행이면 true, null은 이 열이 생기기 전의 행. 화면에는 쓰지 않습니다.';
comment on column public.match_result_disputes.is_demo is '체험용 활동 데이터로 만든 행이면 true, null은 이 열이 생기기 전의 행. 화면에는 쓰지 않습니다.';

-- ===========================================================================
-- 2·3. 봇 기록 (private 스키마, 화면에서 볼 수 없음)
-- ===========================================================================

-- 봇이 처리하다 실패한 대상. 같은 단계·대상은 기록이 지워질 때(7일)까지 다시 시도하지 않습니다.
create table private.bot_failures (
  id bigint generated always as identity primary key,
  failed_at timestamptz not null default now(),
  -- proposal, pay, application, confirm, submit, correction, offer
  step text not null,
  target_id uuid,
  sqlstate text,
  message text
);
create index bot_failures_step_target_idx on private.bot_failures (step, target_id);
comment on table private.bot_failures is '시드 플레이어 봇이 처리하다 실패한 대상과 오류. 7일 뒤 정리 작업이 지웁니다.';

-- 봇이 그날 제안을 보내지 못한 사용자와 사유(no_court, no_sender, no_time_slot). 그날은 다시 시도하지 않습니다.
create table private.bot_offer_skips (
  user_id uuid not null,
  day date not null,
  reason text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
comment on table private.bot_offer_skips is '시드 플레이어 봇이 그날 제안을 보내지 못한 사용자와 사유. 7일 뒤 정리 작업이 지웁니다.';

revoke all on private.bot_failures, private.bot_offer_skips from public, anon, authenticated;

create function private.log_bot_failure(
  p_step text,
  p_target_id uuid,
  p_sqlstate text,
  p_message text
)
returns void
language sql
volatile
set search_path = ''
as $$
  insert into private.bot_failures (step, target_id, sqlstate, message)
  values (p_step, p_target_id, p_sqlstate, left(p_message, 500));
$$;

-- ===========================================================================
-- 8. 시드 판별 통일 (본문은 20261130004500·20261130014000과 같고 시드 판별과 체험용 표시만 바뀜)
-- ===========================================================================

-- 시드 플레이어를 경기에 나오는 정도만큼 반복한 목록. private.is_seed인 사람만 넣습니다.
create or replace function private.seed_player_pool()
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
    on pp.user_id = ('5eed0000-0000-4000-8000-' || lpad(w.n::text, 12, '0'))::uuid
  where private.is_seed(pp.user_id);
$$;

-- 하루치 지난 경기와 결과. 상대 시드는 private.is_seed로 고릅니다.
create or replace function private.seed_fill_past(p_day date, p_now timestamptz default now())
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
      where private.is_seed(pp.user_id)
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
        where private.is_seed(pp.user_id)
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

-- 오늘부터 2주의 열린 매치. 시드는 private.is_seed로 고릅니다.
create or replace function private.seed_fill_upcoming(p_now timestamptz default now())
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
        where private.is_seed(pp.user_id)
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
        where private.is_seed(pp.user_id)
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

-- 체험용 활동 데이터. 시드는 private.is_seed로 고르고, 만든 행을 is_demo로 표시합니다.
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
  v_demo_matches uuid[] := '{}';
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
  where private.is_seed(pp.user_id)
    and pp.onboarding_completed
    and pp.accepts_proposals
    and pp.user_id <> p_user_id;

  select array_agg(pp.user_id order by abs(coalesce(pp.ntrp_value, 3.0) - v_ntrp) + random() * 0.6)
  into v_others
  from public.player_profiles pp
  where private.is_seed(pp.user_id)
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
  v_demo_matches := v_demo_matches || v_m;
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
  v_demo_matches := v_demo_matches || v_m;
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
    v_demo_matches := v_demo_matches || v_m;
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
  v_demo_matches := v_demo_matches || v_m;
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
  v_demo_matches := v_demo_matches || v_m;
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
  v_demo_matches := v_demo_matches || v_m;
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
  v_demo_matches := v_demo_matches || v_m;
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
  v_demo_matches := v_demo_matches || v_m;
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
  v_demo_matches := v_demo_matches || v_m;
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
  v_demo_matches := v_demo_matches || v_m;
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
  v_demo_matches := v_demo_matches || v_m;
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
  v_demo_matches := v_demo_matches || v_m;
  insert into public.match_participants (match_id, user_id, status, source, status_changed_at)
  values (v_m, v_pick[14], 'CONFIRMED', 'HOST', v_start - interval '4 days'),
         (v_m, p_user_id, 'REJECTED', 'APPLICATION', v_start - interval '1 day');

  v_start := ((v_today - 4) + time '19:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_pick[15], 'GENERAL', 'SINGLES', v_start, v_start + interval '2 hours', c_mangwon,
    10000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  v_demo_matches := v_demo_matches || v_m;
  insert into public.match_participants (match_id, user_id, status, source, status_changed_at)
  values (v_m, v_pick[15], 'CONFIRMED', 'HOST', v_start - interval '4 days'),
         (v_m, p_user_id, 'EXPIRED', 'APPLICATION', v_start);

  v_start := ((v_today - 5) + time '09:00') at time zone 'Asia/Seoul';
  insert into public.matches (host_id, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, capacity, ntrp_min, ntrp_max)
  values (v_pick[16], 'GENERAL', 'SINGLES', v_start, v_start + interval '2 hours', c_banpo,
    10000, 2, v_ntrp, v_ntrp)
  returning id into v_m;
  v_demo_matches := v_demo_matches || v_m;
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

  -- 체험용으로 만든 행을 표시합니다. 시드 플레이어 봇은 이 행에 반응하지 않습니다(화면에는 보이지 않음).
  update public.matches set is_demo = true where id = any (v_demo_matches);
  update public.match_participants set is_demo = true where match_id = any (v_demo_matches);
  update public.match_results set is_demo = true where match_id = any (v_demo_matches);
  update public.match_result_disputes d set is_demo = true
  from public.match_results r
  where r.id = d.result_id and r.match_id = any (v_demo_matches);
  -- 제안은 위에서 넣은 4건(받은 제안 1, 보낸 제안 3)입니다. now()는 이 트랜잭션 안에서 같은 값입니다.
  update public.match_proposals set is_demo = true
  where (receiver_id = p_user_id and sender_id = v_pick[1] and created_at = now() - interval '1 hour')
     or (
       sender_id = p_user_id
       and receiver_id = any (v_accepting[1:3])
       and created_at in (now() - interval '2 hours', now() - interval '2 days', now() - interval '3 days')
     );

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

-- ===========================================================================
-- 6. 호스트의 신청 수락·거절 (20261130025500과 같고 입금 기한 조건만 바뀜)
-- 수락했을 때 입금 기한(수락 후 24시간과 경기 1시간 전 중 이른 시각)까지 2시간이 안 남으면 거절합니다.
-- ===========================================================================

create or replace function private.respond_application(
  p_host_id uuid,
  p_match_id uuid,
  p_user_id uuid,
  p_accept boolean,
  p_at timestamptz default now()
)
returns public.match_participants
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_card public.match_cards;
  v_row public.match_participants;
  v_accept boolean := p_accept;
  v_due timestamptz;
begin
  -- 매치 행을 잠근 뒤 인원을 셉니다. 동시에 수락해도 정원을 넘지 않습니다.
  perform 1 from public.matches m where m.id = p_match_id for update;
  select * into v_card from public.match_cards mc where mc.id = p_match_id;
  if v_card.id is null or v_card.host_id <> p_host_id then
    raise exception '매치를 찾지 못했어요.' using errcode = 'RL005';
  end if;

  select * into v_row
  from public.match_participants mp
  where mp.match_id = p_match_id and mp.user_id = p_user_id
  for update;
  if v_row.id is null or v_row.status <> 'PENDING' then
    raise exception '수락 대기 중인 신청이 없어요.' using errcode = 'RL004';
  end if;

  v_due := least(p_at + interval '24 hours', v_card.starts_at - interval '1 hour');
  if v_accept and (
    v_card.match_state <> 'RECRUITING'
    or v_card.active_count >= v_card.capacity
    or (v_card.fee_per_person > 0 and v_due < p_at + interval '2 hours')
  ) then
    v_accept := false;
  end if;

  update public.match_participants
  set status = case
        when not v_accept then 'REJECTED'
        when v_card.fee_per_person = 0 then 'CONFIRMED'
        else 'PAYMENT_PENDING'
      end,
      payment_due_at = case
        when v_accept and v_card.fee_per_person > 0 then v_due
      end,
      paid_at = case when v_accept and v_card.fee_per_person = 0 then p_at end,
      status_changed_at = p_at
  where id = v_row.id
  returning * into v_row;
  return v_row;
end;
$$;

-- ===========================================================================
-- 봇: 시드 플레이어가 실제 사용자에게 먼저 경기를 제안합니다(하루 1건 이하).
-- 일시는 내일~7일 뒤 중 사용자의 선호 시간대(없으면 아무 때나), 코트는 사용자의 활동 지역,
-- 경기 방식은 사용자 선호 중 단식·랠리(둘 다 없으면 단식), 랭킹 매치 50%(랠리 제외), 메시지는 추천 문구 중 하나입니다.
-- 복식은 둘이 수락해도 2/4에서 멈춰 결과까지 갈 수 없어 보내지 않습니다.
-- 보내는 사람은 NTRP 차이 0.5 이하이고 그 시간에 다른 경기가 없는 시드 플레이어 중
-- 활동 지역·선호 시간대가 겹치는 사람을 먼저 고릅니다.
-- 보낼 수 없으면(맞는 시드가 없거나 활동 지역에 코트가 없음) 그날 시도를 사유와 함께 남기고 null을 돌려줍니다.
-- 그날은 다시 시도하지 않습니다.
-- ===========================================================================
create or replace function private.bot_send_offer(p_user_id uuid, p_send_at timestamptz)
returns uuid
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_me public.player_profiles;
  v_today date := (p_send_at at time zone 'Asia/Seoul')::date;
  v_key text := 'bot:offer:' || p_user_id || ':' || (p_send_at at time zone 'Asia/Seoul')::date;
  v_slots text[];
  v_options text[];
  v_formats text[];
  v_offset integer;
  v_day date;
  v_slot text;
  v_hours integer[];
  v_hour integer;
  v_start timestamptz;
  v_format text;
  v_type text;
  v_sender public.player_profiles;
  v_court uuid;
  v_messages text[];
  v_id uuid;
  i integer;
begin
  select * into v_me from public.player_profiles pp where pp.user_id = p_user_id;
  v_slots := case
    when cardinality(v_me.preferred_time_slots) > 0 then v_me.preferred_time_slots
    else array['WEEKDAY_DAY', 'WEEKDAY_EVENING', 'WEEKEND_MORNING', 'WEEKEND_AFTERNOON']
  end;

  -- 사용자 활동 지역의 코트. 없으면 그날 제안을 건너뜁니다.
  select c.id into v_court from public.courts c
  where c.district = any (v_me.activity_districts)
  order by md5(v_key || c.id) limit 1;
  if v_court is null then
    insert into private.bot_offer_skips (user_id, day, reason)
    values (p_user_id, v_today, 'no_court')
    on conflict (user_id, day) do nothing;
    return null;
  end if;

  -- 내일부터 7일 중 키로 정한 날부터 보며, 선호 시간대가 있는 첫날을 고릅니다.
  v_offset := floor(private.seed_rand(v_key || ':day') * 7)::integer;
  for i in 0..6 loop
    v_day := v_today + 1 + ((v_offset + i) % 7);
    select array_agg(s order by s) into v_options
    from unnest(v_slots) as t(s)
    where case
      when extract(isodow from v_day) >= 6 then s in ('WEEKEND_MORNING', 'WEEKEND_AFTERNOON')
      else s in ('WEEKDAY_DAY', 'WEEKDAY_EVENING')
    end;
    exit when coalesce(cardinality(v_options), 0) > 0;
  end loop;
  if coalesce(cardinality(v_options), 0) = 0 then
    insert into private.bot_offer_skips (user_id, day, reason)
    values (p_user_id, v_today, 'no_time_slot')
    on conflict (user_id, day) do nothing;
    return null;
  end if;
  v_slot := v_options[1 + floor(private.seed_rand(v_key || ':slot') * cardinality(v_options))::integer];
  v_hours := case v_slot
    when 'WEEKDAY_DAY' then array[10, 13, 15]
    when 'WEEKDAY_EVENING' then array[19, 20]
    when 'WEEKEND_MORNING' then array[7, 9, 10]
    else array[13, 15]
  end;
  v_hour := v_hours[1 + floor(private.seed_rand(v_key || ':hour') * cardinality(v_hours))::integer];
  v_start := (v_day + make_time(v_hour, 0, 0)) at time zone 'Asia/Seoul';

  select array_agg(f order by f) into v_formats
  from unnest(v_me.preferred_formats) as t(f)
  where f in ('SINGLES', 'RALLY');
  v_format := case
    when coalesce(cardinality(v_formats), 0) > 0 then
      v_formats[1 + floor(private.seed_rand(v_key || ':format') * cardinality(v_formats))::integer]
    else 'SINGLES'
  end;
  v_type := case
    when v_format = 'RALLY' then 'RALLY'
    when private.seed_rand(v_key || ':ranking') < 0.5 then 'RANKING'
    else 'GENERAL'
  end;

  select pp.* into v_sender
  from public.player_profiles pp
  where private.is_seed(pp.user_id)
    and pp.onboarding_completed
    and abs(coalesce(pp.ntrp_value, 3.0) - coalesce(v_me.ntrp_value, 3.0)) <= 0.5
    and not private.has_match_between(pp.user_id, v_start, v_start + interval '2 hours')
    and not exists (
      select 1 from public.match_proposals mp
      where mp.sender_id = pp.user_id and mp.receiver_id = p_user_id and mp.status = 'PENDING'
    )
  order by
    (pp.activity_districts && v_me.activity_districts)::integer
      + (pp.preferred_time_slots && v_me.preferred_time_slots)::integer desc,
    md5(v_key || pp.user_id)
  limit 1;
  if v_sender.user_id is null then
    insert into private.bot_offer_skips (user_id, day, reason)
    values (p_user_id, v_today, 'no_sender')
    on conflict (user_id, day) do nothing;
    return null;
  end if;

  -- 경기 제안 시트의 추천 문구(src/features/proposal/form.ts)와 같습니다.
  v_messages := case
    when v_type = 'RANKING' then
      array['랭킹전 한 판 어때요?', '실력이 비슷해서 제안해요', '시간 맞으면 같이 쳐요', '캔볼 포함입니다']
    else
      array['가볍게 한 게임 해요', '실력이 비슷해서 제안해요', '시간 맞으면 같이 쳐요', '캔볼 포함입니다']
  end;

  insert into public.match_proposals (
    sender_id, receiver_id, mode, match_type, format, starts_at, ends_at, court_id,
    fee_per_person, ntrp_min, ntrp_max, message, respond_by, created_at
  )
  values (
    v_sender.user_id, p_user_id, 'NEW_MATCH', v_type, v_format, v_start,
    v_start + interval '2 hours', v_court,
    (8 + floor(private.seed_rand(v_key || ':fee') * 7)::integer) * 1000,
    least(v_sender.ntrp_value, v_me.ntrp_value), greatest(v_sender.ntrp_value, v_me.ntrp_value),
    v_messages[1 + floor(private.seed_rand(v_key || ':message') * cardinality(v_messages))::integer],
    least(p_send_at + interval '24 hours', v_start - interval '1 hour'), p_send_at
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- ===========================================================================
-- 봇 본체: 5분마다 pg_cron이 부릅니다. p_now는 '지금'이고(시험할 때만 바꿉니다),
-- p_limit은 종류마다 한 번에 처리하는 최대 건수입니다.
-- 반응 시각은 대상 행 id로 정해지므로 몇 번을 실행해도 같은 결정이 같은 시각에 나옵니다.
-- 봇은 시드 플레이어로만 행동하고, 체험용 데이터로 만든 행(is_demo)에는 반응하지 않습니다.
-- is_demo가 비어 있는 옛 행은 '체험용 데이터를 만든 시각 이전의 일'(private.made_by_demo)로 거릅니다.
-- 정원 초과·모집 끝남처럼 알려진 상태 충돌만 정해진 대체 처리를 하고, 그 밖의 오류는 아무것도 바꾸지 않고
-- private.bot_failures에 남깁니다. 한 번 실패한 대상은 그 기록이 지워질 때(7일)까지 다시 시도하지 않습니다.
-- ===========================================================================
create or replace function private.run_mock_bot(p_now timestamptz default now(), p_limit integer default 20)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  r record;
  v_today date := (p_now at time zone 'Asia/Seoul')::date;
  v_score record;
  v_accept boolean;
  n_proposal_accepted integer := 0;
  n_proposal_rejected integer := 0;
  n_paid integer := 0;
  n_application_accepted integer := 0;
  n_application_rejected integer := 0;
  n_result_confirmed integer := 0;
  n_result_disputed integer := 0;
  n_result_submitted integer := 0;
  n_correction_agreed integer := 0;
  n_correction_disagreed integer := 0;
  n_offer_sent integer := 0;
  n_offer_skipped integer := 0;
  n_failed integer := 0;
begin
  perform private.settle_due_items();

  -- 1. 실제 사용자가 시드 플레이어에게 보낸 제안: 보낸 뒤 5분~3시간(기한 전)에 수락 또는 거절.
  --    수락 확률은 NTRP 차이 0.5 이하 80%, 그보다 크면 50%. 그 시간에 다른 경기가 있으면 거절합니다.
  --    수락이 정원 초과(RL002)나 모집 끝남(RL004)으로 막히면 거절하고, 그 밖의 오류는 기록만 남깁니다.
  for r in
    select x.* from (
      select p.id, p.receiver_id, p.starts_at, p.ends_at,
        abs(coalesce(s.ntrp_value, 3.0) - coalesce(rv.ntrp_value, 3.0)) as ntrp_diff,
        private.bot_time('bot:proposal:' || p.id, p.created_at, interval '5 minutes',
          interval '3 hours', p.respond_by) as act_at
      from public.match_proposals p
      join public.player_profiles s on s.user_id = p.sender_id
      join public.player_profiles rv on rv.user_id = p.receiver_id
      where p.status = 'PENDING'
        and p.respond_by > p_now
        and private.is_seed(p.receiver_id)
        and not private.is_seed(p.sender_id)
        and not coalesce(p.is_demo, private.made_by_demo(p.sender_id, p.created_at))
        and not exists (
          select 1 from private.bot_failures f where f.step = 'proposal' and f.target_id = p.id
        )
    ) x
    where x.act_at <= p_now
    order by x.act_at
    limit p_limit
  loop
    v_accept := private.seed_rand('bot:proposal:' || r.id || ':accept')
      < case when r.ntrp_diff <= 0.5 then 0.8 else 0.5 end
      and not private.has_match_between(r.receiver_id, r.starts_at, r.ends_at);
    begin
      if v_accept then
        perform private.accept_proposal(r.receiver_id, r.id, r.act_at);
        n_proposal_accepted := n_proposal_accepted + 1;
      else
        perform private.reject_proposal(r.receiver_id, r.id, r.act_at);
        n_proposal_rejected := n_proposal_rejected + 1;
      end if;
    exception when others then
      if v_accept and sqlstate in ('RL002', 'RL004') then
        begin
          perform private.reject_proposal(r.receiver_id, r.id, r.act_at);
          n_proposal_rejected := n_proposal_rejected + 1;
        exception when others then
          perform private.log_bot_failure('proposal', r.id, sqlstate, sqlerrm);
          n_failed := n_failed + 1;
        end;
      else
        perform private.log_bot_failure('proposal', r.id, sqlstate, sqlerrm);
        n_failed := n_failed + 1;
      end if;
    end;
  end loop;

  -- 2. 시드 플레이어의 입금(실제 사용자와 함께하는 매치): 입금 대기가 된 뒤 10분~2시간(입금 기한 전).
  for r in
    select x.* from (
      select mp.id, mp.match_id, mp.user_id,
        private.bot_time(
          'bot:pay:' || mp.id || ':' || extract(epoch from mp.status_changed_at),
          mp.status_changed_at, interval '10 minutes', interval '2 hours', mp.payment_due_at
        ) as act_at
      from public.match_participants mp
      where mp.status = 'PAYMENT_PENDING'
        and mp.payment_due_at > p_now
        and private.is_seed(mp.user_id)
        and exists (
          select 1 from public.match_participants o
          where o.match_id = mp.match_id
            and o.status in ('PENDING', 'PAYMENT_PENDING', 'CONFIRMED')
            and not private.is_seed(o.user_id)
        )
        and not exists (
          select 1 from private.bot_failures f where f.step = 'pay' and f.target_id = mp.id
        )
    ) x
    where x.act_at <= p_now
    order by x.act_at
    limit p_limit
  loop
    begin
      perform private.pay_fee(r.user_id, r.match_id, r.act_at);
      n_paid := n_paid + 1;
    exception when others then
      perform private.log_bot_failure('pay', r.id, sqlstate, sqlerrm);
      n_failed := n_failed + 1;
    end;
  end loop;

  -- 3. 실제 사용자가 시드 호스트 매치에 낸 신청: 신청 뒤 10분~3시간(경기 시작 4시간 전까지)에
  --    수락 75%, 거절 25%. 정원이 찼거나 입금 기한까지 2시간이 안 남으면 거절합니다(respond_application).
  --    경기 4시간 전보다 늦게 들어온 신청은 바로 반응합니다.
  for r in
    select x.* from (
      select mp.id, mp.match_id, mp.user_id, m.host_id,
        'bot:apply:' || mp.id || ':' || extract(epoch from mp.status_changed_at) as decision_key,
        private.bot_time(
          'bot:apply:' || mp.id || ':' || extract(epoch from mp.status_changed_at),
          mp.status_changed_at, interval '10 minutes', interval '3 hours',
          m.starts_at - interval '4 hours'
        ) as act_at
      from public.match_participants mp
      join public.matches m on m.id = mp.match_id
      where mp.status = 'PENDING'
        and mp.source = 'APPLICATION'
        and m.status = 'OPEN'
        and m.starts_at - interval '1 hour' > p_now
        and private.is_seed(m.host_id)
        and not private.is_seed(mp.user_id)
        and not coalesce(mp.is_demo, private.made_by_demo(mp.user_id, mp.status_changed_at))
        and not exists (
          select 1 from private.bot_failures f where f.step = 'application' and f.target_id = mp.id
        )
    ) x
    where x.act_at <= p_now
    order by x.act_at
    limit p_limit
  loop
    begin
      if (
        private.respond_application(
          r.host_id, r.match_id, r.user_id,
          private.seed_rand(r.decision_key || ':accept') < 0.75, r.act_at
        )
      ).status = 'REJECTED' then
        n_application_rejected := n_application_rejected + 1;
      else
        n_application_accepted := n_application_accepted + 1;
      end if;
    exception when others then
      perform private.log_bot_failure('application', r.id, sqlstate, sqlerrm);
      n_failed := n_failed + 1;
    end;
  end loop;

  -- 4. 실제 사용자가 입력한 결과: 입력 뒤 10분~6시간(확인 기한 전)에 상대 팀 시드 한 명이
  --    확인 90%, 조금 다른 스코어로 수정 요청 10%. 다른 스코어를 만들 수 없으면(RL006) 확인하고,
  --    그 밖의 오류는 기록만 남깁니다.
  for r in
    select x.* from (
      select res.id, res.team_a_games, res.team_b_games,
        (select t.u from unnest(res.team_b) as t(u) where private.is_seed(t.u) order by t.u limit 1)
          as seed_id,
        private.bot_time('bot:confirm:' || res.id, res.submitted_at, interval '10 minutes',
          interval '6 hours', res.confirm_by) as act_at
      from public.match_results res
      where res.status = 'PENDING_CONFIRMATION'
        and res.confirm_by > p_now
        and not private.is_seed(res.submitted_by)
        and exists (select 1 from unnest(res.team_b) as t(u) where private.is_seed(t.u))
        and not coalesce(res.is_demo, private.made_by_demo(res.submitted_by, res.submitted_at))
        and not exists (
          select 1 from private.bot_failures f where f.step = 'confirm' and f.target_id = res.id
        )
    ) x
    where x.act_at <= p_now
    order by x.act_at
    limit p_limit
  loop
    v_accept := private.seed_rand('bot:confirm:' || r.id || ':agree') < 0.9;
    begin
      if v_accept then
        perform private.confirm_result(r.seed_id, r.id, r.act_at);
        n_result_confirmed := n_result_confirmed + 1;
      else
        select * into v_score from private.nearby_score(r.team_a_games, r.team_b_games);
        perform private.dispute_result(
          r.seed_id, r.id, 'SCORE_MISMATCH', null, '마지막 세트 스코어가 조금 달라요',
          v_score.a_games, v_score.b_games, r.act_at
        );
        n_result_disputed := n_result_disputed + 1;
      end if;
    exception when others then
      if not v_accept and sqlstate = 'RL006' then
        begin
          perform private.confirm_result(r.seed_id, r.id, r.act_at);
          n_result_confirmed := n_result_confirmed + 1;
        exception when others then
          perform private.log_bot_failure('confirm', r.id, sqlstate, sqlerrm);
          n_failed := n_failed + 1;
        end;
      else
        perform private.log_bot_failure('confirm', r.id, sqlstate, sqlerrm);
        n_failed := n_failed + 1;
      end if;
    end;
  end loop;

  -- 5. 실제 사용자와 시드 플레이어가 함께 친 랭킹 매치에 경기 후 2시간이 지나도 결과가 없으면
  --    2~3시간 사이(입력 기한 3일 안)에 60% 확률로 시드 플레이어가 결과를 입력합니다.
  --    복식은 시드 플레이어가 2명 이상인 매치만 후보로 봅니다(두 시드가 한 팀으로 입력).
  for r in
    select x.* from (
      select m.id,
        private.bot_time('bot:submit:' || m.id, m.ends_at + interval '2 hours', interval '0 minutes',
          interval '1 hour', m.ends_at + interval '3 days') as act_at
      from public.matches m
      where m.match_type = 'RANKING'
        and m.status = 'OPEN'
        and m.ends_at + interval '2 hours' <= p_now
        and m.ends_at + interval '3 days' > p_now
        and not exists (select 1 from public.match_results res where res.match_id = m.id)
        and (
          select count(*) from public.match_participants c
          where c.match_id = m.id and c.status = 'CONFIRMED'
        ) = private.capacity_for(m.format)
        and (
          select count(*) from public.match_participants c
          where c.match_id = m.id and c.status = 'CONFIRMED' and private.is_seed(c.user_id)
        ) >= case when m.format in ('DOUBLES', 'MIXED_DOUBLES') then 2 else 1 end
        and exists (
          select 1 from public.match_participants c
          where c.match_id = m.id and c.status = 'CONFIRMED' and not private.is_seed(c.user_id)
        )
        and not coalesce(m.is_demo, exists (
          select 1 from public.match_participants c
          where c.match_id = m.id and c.status = 'CONFIRMED'
            and private.made_by_demo(c.user_id, m.ends_at)
        ))
        and private.seed_rand('bot:submit:' || m.id || ':go') < 0.6
        and not exists (
          select 1 from private.bot_failures f where f.step = 'submit' and f.target_id = m.id
        )
    ) x
    where x.act_at <= p_now
    order by x.act_at
    limit p_limit
  loop
    begin
      if private.bot_submit_result(r.id, r.act_at) then
        n_result_submitted := n_result_submitted + 1;
      end if;
    exception when others then
      perform private.log_bot_failure('submit', r.id, sqlstate, sqlerrm);
      n_failed := n_failed + 1;
    end;
  end loop;

  -- 6. 실제 사용자가 시드 플레이어의 결과에 수정을 요청: 요청 뒤 10분~6시간(응답 기한 전)에
  --    입력한 시드가 동의 70%, 동의하지 않음 30%(운영진 확인).
  for r in
    select x.* from (
      select d.id, d.respondent_id,
        private.bot_time('bot:correction:' || d.id, d.created_at, interval '10 minutes',
          interval '6 hours', d.respond_by) as act_at
      from public.match_result_disputes d
      where d.status = 'AWAITING_SUBMITTER'
        and d.respond_by > p_now
        and private.is_seed(d.respondent_id)
        and not private.is_seed(d.raised_by)
        and not coalesce(d.is_demo, private.made_by_demo(d.raised_by, d.created_at))
        and not exists (
          select 1 from private.bot_failures f where f.step = 'correction' and f.target_id = d.id
        )
    ) x
    where x.act_at <= p_now
    order by x.act_at
    limit p_limit
  loop
    begin
      v_accept := private.seed_rand('bot:correction:' || r.id || ':agree') < 0.7;
      perform private.respond_correction(r.respondent_id, r.id, v_accept, r.act_at);
      if v_accept then
        n_correction_agreed := n_correction_agreed + 1;
      else
        n_correction_disagreed := n_correction_disagreed + 1;
      end if;
    exception when others then
      perform private.log_bot_failure('correction', r.id, sqlstate, sqlerrm);
      n_failed := n_failed + 1;
    end;
  end loop;

  -- 7. 시드 플레이어가 먼저 보내는 제안: 온보딩을 마치고 '경기 제안 받기'를 켠 실제 사용자에게
  --    하루 한 번, 그날 9~22시 중 키로 정한 시각에 보냅니다. 시드 플레이어가 보낸 응답 대기 제안이
  --    있거나, 그날 이미 보냈거나, 그날 보내지 못한 기록(private.bot_offer_skips)이 있으면 건너뜁니다.
  --    시드 판별은 private.is_seed만 씁니다(이메일이 없는 사용자도 대상).
  for r in
    select x.* from (
      select pp.user_id,
        ((v_today + time '09:00') at time zone 'Asia/Seoul')
          + private.seed_rand('bot:offer:' || pp.user_id || ':' || v_today) * interval '13 hours'
          as act_at
      from public.player_profiles pp
      where pp.onboarding_completed
        and pp.accepts_proposals
        and not private.is_seed(pp.user_id)
        and not exists (
          select 1 from public.match_proposals mp
          where mp.receiver_id = pp.user_id and mp.status = 'PENDING' and private.is_seed(mp.sender_id)
        )
        and not exists (
          select 1 from public.match_proposals mp
          where mp.receiver_id = pp.user_id
            and private.is_seed(mp.sender_id)
            and (mp.created_at at time zone 'Asia/Seoul')::date = v_today
        )
        and not exists (
          select 1 from private.bot_offer_skips k where k.user_id = pp.user_id and k.day = v_today
        )
        and not exists (
          select 1 from private.bot_failures f
          where f.step = 'offer' and f.target_id = pp.user_id
            and (f.failed_at at time zone 'Asia/Seoul')::date = v_today
        )
    ) x
    where x.act_at <= p_now
    order by x.act_at
    limit p_limit
  loop
    begin
      if private.bot_send_offer(r.user_id, r.act_at) is not null then
        n_offer_sent := n_offer_sent + 1;
      else
        n_offer_skipped := n_offer_skipped + 1;
      end if;
    exception when others then
      perform private.log_bot_failure('offer', r.user_id, sqlstate, sqlerrm);
      n_failed := n_failed + 1;
    end;
  end loop;

  return jsonb_build_object(
    'proposal_accepted', n_proposal_accepted,
    'proposal_rejected', n_proposal_rejected,
    'paid', n_paid,
    'application_accepted', n_application_accepted,
    'application_rejected', n_application_rejected,
    'result_confirmed', n_result_confirmed,
    'result_disputed', n_result_disputed,
    'result_submitted', n_result_submitted,
    'correction_agreed', n_correction_agreed,
    'correction_disagreed', n_correction_disagreed,
    'offer_sent', n_offer_sent,
    'offer_skipped', n_offer_skipped,
    'failed', n_failed
  );
end;
$$;

-- private 함수는 아무에게도 실행 권한을 주지 않습니다.
revoke execute on all functions in schema private from public, anon, authenticated;
