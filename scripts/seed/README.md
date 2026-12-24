# 플레이어 탭 시드 데이터

플레이어 탭(소셜, 경기 제안, 매치 현황, 랭킹, 경기 결과) 화면을 채울 가짜 데이터입니다.

- 가짜 플레이어 40명 (로그인할 수 없는 계정, 지어낸 닉네임·성별·연령대)
- 지난 6주의 경기와 확정된 결과, 랭킹 포인트 (이번 주·이번 달·지난주·지난달 순위가 모두 나옵니다)
- 앞으로 2주의 열린 랭킹·일반 매치
- 플레이어끼리 주고받은 경기 제안, 함께 친 사람 후기 태그
- 매시간 자동 갱신: 지나간 경기와 결과, 앞으로 2주의 열린 매치를 계속 채웁니다(아래 "자동 갱신")
- 시드 플레이어 봇: 가짜 플레이어가 테스터의 제안·신청·결과에 반응하고 먼저 제안도 보냅니다(아래 "시드 플레이어 봇")

이번 작업에 한해 관리자가 정한 예외가 있습니다.

- 풍성한 목 데이터는 `src/mocks`가 아니라 Supabase DB에 넣습니다. `src/mocks`에는 Supabase 없이 화면이 한 번씩 그려질 정도만 둡니다.
- 실험용 DB와 운영 DB 둘 다 넣습니다(지금 실제 사용자 없음).

`supabase/migrations`에 넣지 않은 이유: migration은 운영 DB에 자동 적용되고 다시 실행되지 않습니다. 가짜 플레이어, 제안, 후기는 처음 한 번 넣는 데이터라 따로 둡니다. 경기를 만드는 함수와 자동 갱신 작업은 migration(`20261130004500_add_mock_data_refresh`)에 있습니다.

## 운영 DB에 넣는 순서

1. 플레이어 탭 PR을 `main`에 합칩니다. Supabase GitHub 연동이 migration(`20261129230000_create_player_tab_tables`, `20261129230100_create_player_tab_functions`, `20261130004500_add_mock_data_refresh`)을 운영 DB에 적용합니다.
2. Supabase 대시보드에서 운영 프로젝트(`rallit-prototype`)의 Database > Migrations에 세 migration이 보이는지 확인합니다.
3. 운영 프로젝트의 SQL Editor에 `player_tab_seed.sql` 전체를 붙여 넣고 실행합니다.
4. 마지막 결과 표에서 `seed_players`가 40이고 `matches`, `results`, `ranking_points`가 0보다 큰지 확인합니다.
5. 그다음부터는 자동 갱신이 매시간 경기를 채웁니다. 다시 실행할 필요가 없습니다.

실험용 DB(`rallit-prototype-dev`)에는 이미 넣어 두었습니다.

## 자동 작업 목록

| 작업                       | 주기                       | 하는 일                                                | 끄기                                                  |
| -------------------------- | -------------------------- | ------------------------------------------------------ | ----------------------------------------------------- |
| `rallit-refresh-mock-data` | 매시 5분                   | 시드 플레이어끼리의 지난 경기와 앞으로 2주 매치 채우기 | `select cron.unschedule('rallit-refresh-mock-data');` |
| `rallit-mock-bot`          | 5분마다                    | 시드 플레이어가 테스터에게 반응하고 먼저 제안          | `select cron.unschedule('rallit-mock-bot');`          |
| `rallit-settle-matches`    | 5분마다(2분부터)           | 모집 마감과 인원 미달 처리(시드용이 아니라 켜 둠)      | `select cron.unschedule('rallit-settle-matches');`    |
| `rallit-cron-log-cleanup`  | 매일 04:10 UTC(서울 13:10) | 7일보다 오래된 pg_cron 실행 기록과 봇 기록 지우기      | `select cron.unschedule('rallit-cron-log-cleanup');`  |

다시 켜는 방법은 각 절에 있습니다. 같은 이름으로 `cron.schedule`을 다시 부르면 하나만 남습니다.

## 자동 갱신

시드를 한 번 넣으면 Supabase Cron(pg_cron) 작업 `rallit-refresh-mock-data`가 매시 5분에 `private.refresh_mock_data()`를 실행합니다. 이 함수는 다음을 합니다.

- 최근 3일(오늘 포함)의 지난 경기: 끝난 지 30분이 지난 경기만 확정된 결과, 랭킹 포인트와 함께 만듭니다. 하루 6~9경기(07~21시)입니다.
- 앞으로 2주의 열린 매치: 날마다 비어 있는 자리를 채웁니다. 시작이 3시간보다 많이 남은 것만 만듭니다.
- 기한이 지난 제안, 신청, 결과 확인을 정리합니다(`private.settle_due_items()`).

그래서 화면을 열 때마다 '이번 주', '이번 달' 순위와 최근 경기가 채워져 있습니다. 새 주는 월요일 첫 경기가 끝난 뒤 다음 정각 5분에 순위가 생기므로, 그 전(월요일 이른 시각)에는 '주 시작' 화면이 보입니다.

알아 둘 점:

- 가짜 플레이어(`5eed0000-...`)끼리의 경기만 만듭니다. 실제 사용자(테스터)의 데이터는 만들거나 바꾸지 않습니다. 가짜 플레이어가 없으면 아무것도 하지 않습니다.
- 날짜와 경기 번호로 정해지는 값이라 몇 번을 실행해도 같은 경기가 나오고, 경기마다 고정 id로 중복을 막습니다.
- 함수는 `private` 스키마에 있고 화면(로그인한 사용자 포함)에서는 부를 수 없습니다. 작업과 SQL Editor에서만 실행합니다.

작업 상태 확인 (SQL Editor):

```sql
-- 등록된 작업
select jobid, jobname, schedule, command, active from cron.job;

-- 최근 실행 결과
select status, return_message, start_time
from cron.job_run_details
order by start_time desc
limit 5;
```

지금 바로 한 번 채우기:

```sql
select private.refresh_mock_data();
```

끄기와 다시 켜기:

```sql
-- 끄기
select cron.unschedule('rallit-refresh-mock-data');

-- 다시 켜기 (같은 이름으로 등록하면 하나만 남습니다)
select cron.schedule('rallit-refresh-mock-data', '5 * * * *', 'select private.refresh_mock_data()');
```

작업을 오래 꺼 두었거나(3일 넘게) 빈 날이 생겼으면 `player_tab_seed.sql`을 다시 실행합니다. 지난 6주와 앞으로 2주의 빈 경기를 채웁니다.

## 시드 플레이어 봇

테스터 혼자서도 제안부터 랭킹까지 흐름을 끝까지 체험할 수 있게, 시드 플레이어가 테스터에게 반응합니다. Supabase Cron 작업 `rallit-mock-bot`이 5분마다 `private.run_mock_bot()`을 실행합니다(migration `20261130022000_add_mock_bot`, `20261130031500_polish_mock_bot`).

| 테스터가 한 일                          | 시드 플레이어의 반응                                                                                    | 언제                                                           |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| 시드 플레이어에게 제안                  | 수락(NTRP 차이 0.5 이하 80%, 그보다 크면 50%) 또는 거절. 그 시간에 다른 경기가 있으면 거절              | 보낸 뒤 5분~3시간(응답 기한 전)                                |
| (수락해서 시드가 입금 대기)             | 입금 체험 -> 매치 확정                                                                                  | 수락 뒤 10분~2시간(입금 기한 전)                               |
| 시드 호스트 매치에 신청                 | 호스트가 수락 75%(테스터는 입금 대기) 또는 거절 25%. 정원이 찼거나 입금 기한까지 2시간이 안 남으면 거절 | 신청 뒤 10분~3시간(경기 4시간 전까지, 그보다 늦은 신청은 바로) |
| 함께 친 랭킹 매치의 결과 입력           | 상대 팀 시드가 확인 90% 또는 조금 다른 스코어로 수정 요청 10%                                           | 입력 뒤 10분~6시간(확인 기한 전)                               |
| 경기 후 2시간 동안 결과를 입력하지 않음 | 60% 확률로 시드가 결과를 입력(테스터에게 결과 확인 요청). 복식은 시드가 2명 이상일 때만                 | 경기 후 2~3시간                                                |
| 시드가 입력한 결과에 수정 요청          | 시드가 동의 70% 또는 동의하지 않음 30%(운영진 확인)                                                     | 요청 뒤 10분~6시간(응답 기한 전)                               |
| '경기 제안 받기'를 켬                   | 시드 플레이어가 먼저 제안(하루 1건 이하, 응답 대기 제안이 없을 때)                                      | 매일 9~22시 중 사용자마다 정해진 시각                          |

- 반응 시각과 결정은 대상 행 id로 정해지는 값이라 몇 번을 실행해도 같습니다. 밤(서울 23시~8시)에 걸리면 다음 날 아침 8시대로 미룹니다.
- 봇은 시드 플레이어로만 행동합니다. 테스터 쪽 행은 정상 흐름(제안 받기, 수락으로 생긴 매치, 결과 확인 요청)으로만 생깁니다.
- 먼저 보내는 제안은 온보딩을 마치고 '경기 제안 받기'를 켠 사용자에게만 갑니다. 일시는 내일~7일 뒤의 선호 시간대, 코트는 활동 지역, 경기 방식은 선호 경기 방식 중 단식·랠리(둘 다 없으면 단식), 랭킹 매치 50%(랠리 제외), 메시지는 추천 문구 중 하나입니다. 복식은 둘이 수락해도 2/4에서 멈춰 보내지 않습니다.
- 제안을 보내지 못하면(활동 지역에 코트가 없음, 맞는 시드 플레이어가 없음, 맞는 시간대가 없음) `private.bot_offer_skips`에 사유를 남기고 그날은 다시 시도하지 않습니다.
- '체험용 데이터 채우기'로 만든 행(`is_demo`가 true)에는 반응하지 않습니다. 체험용 데이터는 처음 만든 모습 그대로 둡니다. 이 표시가 생기기 전의 행(`is_demo`가 비어 있음)은 '체험용 데이터를 만든 시각 이전의 일'로 거릅니다.
- 정원 초과, 모집 끝남처럼 알려진 상태 충돌만 거절 등으로 대신 처리합니다. 그 밖의 오류는 아무것도 바꾸지 않고 `private.bot_failures`에 남기며, 그 대상은 기록이 지워질 때(7일)까지 다시 시도하지 않습니다.
- 한 번 실행할 때 종류마다 20건까지 처리합니다.
- 시드 호스트 매치도 인원 미달 규칙을 따릅니다(migration `20261224120000_update_match_recruit_rules`). 확정 게스트가 있으면 시작 1시간 전에 지금 인원으로 진행하고, 없으면 취소하지 않고 시작 시각까지 그대로 둡니다. 봇은 인원 미달 후속 조치를 고르지 않습니다.

지금 바로 한 번 실행하기와 상태 확인:

```sql
select private.run_mock_bot();

select status, return_message, start_time
from cron.job_run_details d join cron.job j on j.jobid = d.jobid
where j.jobname = 'rallit-mock-bot'
order by start_time desc
limit 5;

-- 봇이 처리하지 못한 대상과 오류
select failed_at, step, target_id, sqlstate, message
from private.bot_failures
order by failed_at desc
limit 20;

-- 봇이 제안을 보내지 못한 사용자와 사유
select user_id, day, reason from private.bot_offer_skips order by day desc limit 20;
```

끄기와 다시 켜기:

```sql
-- 끄기
select cron.unschedule('rallit-mock-bot');

-- 다시 켜기
select cron.schedule('rallit-mock-bot', '*/5 * * * *', 'select private.run_mock_bot()');
```

## 실행 기록 정리

pg_cron은 실행 기록을 스스로 지우지 않아, 5분 작업이 있으면 하루 300건 남짓 쌓입니다. `rallit-cron-log-cleanup`이 매일 04:10 UTC(서울 13:10)에 `private.cleanup_logs()`를 실행해 7일보다 오래된 pg_cron 실행 기록(`cron.job_run_details`)과 봇 기록(`private.bot_failures`, `private.bot_offer_skips`)만 지웁니다(migration `20261130023500_add_cron_log_cleanup`, `20261130032000_extend_log_cleanup`). 사용자 데이터는 지우지 않습니다.

```sql
-- 지금 바로 한 번 정리하기(지운 건수를 돌려줍니다)
select private.cleanup_logs();

-- 끄기
select cron.unschedule('rallit-cron-log-cleanup');

-- 다시 켜기
select cron.schedule('rallit-cron-log-cleanup', '10 4 * * *', 'select private.cleanup_logs()');
```

## 다시 실행하기

여러 번 실행해도 중복되지 않습니다. 이미 있는 계정, 경기, 제안, 후기는 건너뜁니다.

## 체험용 활동 데이터

테스터 본인에게 받은 제안, 보낸 제안, 끝난 경기, 결과 입력·확인·수정 요청, 입금 대기, 수락 대기, 랭킹 기록을 만들어 줍니다. 시드 플레이어가 있어야 하고, 한 사람에게 한 번만 만들 수 있습니다.

- 화면: 소셜 첫 화면의 '체험용 데이터 채우기' 버튼 (`create_my_demo_activity` 함수)
- 이미 가입한 사용자에게 SQL로 만들 때 (SQL Editor):

```sql
-- 닉네임으로 사용자 id를 찾습니다.
select id, nickname from public.profiles where nickname = '테스터닉네임';

-- 찾은 id로 만듭니다.
select private.create_demo_activity('사용자-id');
```

실험용 DB에서는 시드 플레이어 '가은'(`seed-player-36@seed.rallit.invalid`)에게 체험용 활동을 한 번 만들어 두었습니다.

## 지우기

관리자가 요청할 때만 합니다. 운영 DB에서는 지울 행을 먼저 조회해 보여 준 뒤 실행합니다.

```sql
-- 먼저 자동 갱신과 봇을 끕니다. (가짜 플레이어가 없으면 작업은 아무것도 하지 않지만, 남겨 둘 이유가 없습니다.)
select cron.unschedule('rallit-refresh-mock-data');
select cron.unschedule('rallit-mock-bot');

-- 지울 가짜 플레이어 확인(이메일과 id 두 조건을 모두 만족하는 계정만)
select id, email from auth.users
where email like '%@seed.rallit.invalid' and id::text like '5eed0000-%';

-- 가짜 플레이어를 지우면 그들이 연 매치, 참가, 결과, 포인트, 후기, 제안이 함께 지워집니다.
-- 테스터의 체험용 활동도 대부분 시드 플레이어와 엮여 있어 함께 사라집니다.
delete from auth.users
where email like '%@seed.rallit.invalid' and id::text like '5eed0000-%';

-- 체험용 활동을 다시 만들 수 있게 기록도 지웁니다.
delete from public.demo_activity_runs;
```
