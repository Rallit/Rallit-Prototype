# 플레이어 탭 시드 데이터

플레이어 탭(소셜, 경기 제안, 매치 현황, 랭킹, 경기 결과) 화면을 채울 가짜 데이터입니다.

- 가짜 플레이어 40명 (로그인할 수 없는 계정, 지어낸 닉네임·성별·연령대)
- 지난 6주의 경기와 확정된 결과, 랭킹 포인트 (이번 주·이번 달·지난주·지난달 순위가 모두 나옵니다)
- 앞으로 2주의 열린 랭킹·일반 매치
- 플레이어끼리 주고받은 경기 제안, 함께 친 사람 후기 태그

이번 작업에 한해 관리자가 정한 예외가 있습니다.

- 풍성한 목 데이터는 `src/mocks`가 아니라 Supabase DB에 넣습니다. `src/mocks`에는 Supabase 없이 화면이 한 번씩 그려질 정도만 둡니다.
- 실험용 DB와 운영 DB 둘 다 넣습니다(지금 실제 사용자 없음).

`supabase/migrations`에 넣지 않은 이유: migration은 운영 DB에 자동 적용되고 다시 실행되지 않습니다. 시드는 시각을 실행한 날 기준으로 만들고, 필요하면 다시 실행해서 채우는 데이터라 따로 둡니다.

## 운영 DB에 넣는 순서

1. 플레이어 탭 PR을 `main`에 합칩니다. Supabase GitHub 연동이 migration 두 개(`20261129230000_create_player_tab_tables`, `20261129230100_create_player_tab_functions`)를 운영 DB에 적용합니다.
2. Supabase 대시보드에서 운영 프로젝트(`rallit-prototype`)의 Database > Migrations에 두 migration이 보이는지 확인합니다.
3. 운영 프로젝트의 SQL Editor에 `player_tab_seed.sql` 전체를 붙여 넣고 실행합니다.
4. 마지막 결과 표에서 `seed_players`가 40이고 `matches`, `results`, `ranking_points`가 0보다 큰지 확인합니다.

실험용 DB(`rallit-prototype-dev`)에는 이미 넣어 두었습니다.

## 다시 실행하기

여러 번 실행해도 중복되지 않습니다. 이미 만든 날의 경기는 건너뜁니다.

경기 기록은 실행한 날 기준이라, 며칠이 지나면 '이번 주' 순위가 비어 갑니다. 그때 다시 실행하면 그사이 지나간 날의 경기와 앞으로 2주의 열린 매치가 더해집니다. 새 주가 막 시작했을 때(월요일 이른 시각) 실행하면 이번 주 경기가 거의 없어 '주 시작' 화면이 보입니다.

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
-- 지울 가짜 플레이어 확인
select id, email from auth.users where email like '%@seed.rallit.invalid';

-- 가짜 플레이어를 지우면 그들이 연 매치, 참가, 결과, 포인트, 후기, 제안이 함께 지워집니다.
-- 테스터의 체험용 활동도 대부분 시드 플레이어와 엮여 있어 함께 사라집니다.
delete from auth.users where email like '%@seed.rallit.invalid';

-- 체험용 활동을 다시 만들 수 있게 기록도 지웁니다.
delete from public.demo_activity_runs;
```
