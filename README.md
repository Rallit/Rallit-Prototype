# Rallit Prototype

Rallit PM이 기능 아이디어를 빠르게 화면으로 만들어 검증하는 프로토타입 저장소입니다.
디자인은 Rallit-FE의 디자인 시스템을 그대로 따릅니다.

## 시작하기

Node.js 22 이상이 필요합니다.

```sh
npm install
npm run dev
```

브라우저에서 http://localhost:3002 을 엽니다.

| 주소               | 화면                                                          |
| ------------------ | ------------------------------------------------------------- |
| `/`                | 첫 화면과 로그인. 로그인하면 온보딩이나 홈으로 갑니다         |
| `/home`            | 홈 탭 (매치 찾기, 매치 상세, 매치 열기, 알림)                 |
| `/players`         | 플레이어 탭 소셜 (아래 "화면과 경로")                         |
| `/players/ranking` | 플레이어 탭 랭킹                                              |
| `/matches`         | 매치 현황 탭 (내가 연 매치와 신청한 매치 관리)                |
| `/my`              | 마이 탭 (프로필 수정, 환불 관리, 지난 매치, 설정)             |
| `/design-system`   | 색상, 타이포그래피, 컴포넌트 카탈로그 (서비스에서 링크 안 함) |

## AI와 함께 작업하기

작업 규칙은 [AGENTS.md](AGENTS.md)에 있습니다. Claude Code는 `CLAUDE.md`를 통해 같은 문서를 읽습니다.

브랜치를 만들고 PR을 거쳐 베타에 올리는 순서는 [CONTRIBUTING.md](CONTRIBUTING.md)에 있습니다.

## Supabase 연결

Supabase 프로젝트는 두 개입니다. 실험과 실제 사용자 데이터를 섞지 않기 위해서입니다.

| DB     | 프로젝트               | 쓰는 곳                              |
| ------ | ---------------------- | ------------------------------------ |
| 실험용 | `rallit-prototype-dev` | 로컬 개발, PR 미리보기 배포, AI 작업 |
| 운영   | `rallit-prototype`     | `main` 배포 (실제 사용자)            |

로컬에서는 아래 한 줄이면 실험용 DB에 연결됩니다. 새 프로젝트를 만들 필요가 없습니다.

```sh
cp .env.example .env.local
```

- `.env.local`은 커밋하지 않습니다. 올라가면 CI가 실패합니다.
- 운영 DB 값은 Vercel 환경변수에만 있습니다. `.env.local`에 운영 DB 값을 넣으면 개발 서버가 오류를 냅니다.
- 테이블을 바꿀 때는 `supabase/migrations/`에 SQL을 남기고, 실험용 DB에 먼저 적용해 확인합니다. `main`에 합치면 Supabase GitHub 연동이 운영 DB에 자동으로 적용합니다. PR에서는 `Migrations` 검사가 빈 DB에 SQL을 적용해 봅니다.
- `.env.local`을 비우면 Supabase 없이 목 데이터로 동작합니다.

무료 플랜은 일주일 동안 사용량이 적으면 프로젝트가 일시정지됩니다. 실험용 DB가 멈춰 있으면 Supabase 대시보드에서 다시 켭니다.

## 화면과 경로

모든 화면은 Figma 정식 섹션을 옮겼습니다. 첫 화면과 온보딩을 뺀 나머지는 로그인과 온보딩을 마친 뒤에 볼 수 있습니다.

| 탭        | 화면                                     | 경로                                                                      |
| --------- | ---------------------------------------- | ------------------------------------------------------------------------- |
| 홈        | 매치 찾기                                | `/home`                                                                   |
| 홈        | 종료 매치 (결과를 입력할 매치 목록)      | `/matches/finished`                                                       |
| 홈        | 매치 상세와 참가 신청                    | `/matches/:matchId`                                                       |
| 홈        | 매치 열기, 매치 정보 입력, 열기 완료     | `/matches/new`, `/matches/new/info`, `/matches/:matchId/opened`           |
| 홈        | 알림                                     | `/notifications`                                                          |
| 플레이어  | 소셜                                     | `/players`                                                                |
| 플레이어  | 나와 맞는 플레이어                       | `/players/matching`                                                       |
| 플레이어  | 공개 프로필                              | `/players/:userId`                                                        |
| 플레이어  | 경기 제안                                | `/players/:userId/propose` (`?ranking=1`이면 랭킹 매치로 제안)            |
| 플레이어  | 받은 제안, 보낸 제안 전체보기            | `/players/proposals/received`, `/players/proposals/sent`                  |
| 플레이어  | 받은 제안 상세                           | `/proposals/:proposalId`                                                  |
| 플레이어  | 랭킹, 랭킹 매치 상대 찾기, 관심 플레이어 | `/players/ranking`, `/players/ranking/find`, `/players/ranking/following` |
| 매치 현황 | 매치 현황, 참여 대기 전체보기            | `/matches`, `/matches/waiting`                                            |
| 매치 현황 | 내가 연 매치 관리                        | `/matches/:matchId/manage`                                                |
| 매치 현황 | 내가 신청한 매치의 진행 상황             | `/matches/:matchId/status`                                                |
| 매치 현황 | 결과 기록                                | `/matches/:matchId/result`                                                |
| 마이      | 마이, 프로필 수정, 설정                  | `/my`, `/my/profile/edit`, `/my/settings`                                 |
| 마이      | 지난 매치, 매치 결과                     | `/my/matches`, `/my/matches/:matchId`                                     |
| 마이      | 환불 관리, 계좌 수정 (화면만 있음)       | `/my/refunds`, `/my/refunds/account`                                      |

`/matches/:matchId/confirm`, `/dispute`, `/correction`, `/ranking-change`는 예전 세트 방식으로 입력한 결과에만 쓰는 화면입니다. 결제는 붙이지 않아서 수락하면 바로 참가가 확정되고, 환불 목록은 실제 앱에서 늘 비어 있습니다.

데이터는 Supabase DB 함수(RPC)로 읽고 씁니다. 테이블과 함수는 `supabase/migrations/`에 있습니다.

### 목데이터 자동 갱신

실험용 DB와 운영 DB 모두 가짜 플레이어 40명(시드 플레이어)과 경기 기록이 있습니다. 이 데이터를 위한 Supabase Cron 작업은 세 개입니다.

| 작업                       | 주기                       | 하는 일                                                                                                       |
| -------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `rallit-refresh-mock-data` | 매시 5분                   | 시드 플레이어끼리의 지난 경기와 앞으로 2주 매치를 채워 이번 주·이번 달 순위를 늘 채워 둠                      |
| `rallit-mock-bot`          | 5분마다                    | 시드 플레이어가 테스터의 제안·신청·결과에 반응하고, '경기 제안 받기'를 켠 사용자에게 먼저 제안(하루 1건 이하) |
| `rallit-cron-log-cleanup`  | 매일 04:10 UTC(서울 13:10) | 7일보다 오래된 pg_cron 실행 기록과 봇 기록 지우기(사용자 데이터는 지우지 않음)                                |

- 시드 플레이어는 이메일이 `@seed.rallit.invalid`, id가 `5eed0000-`로 시작합니다. 로그인할 수 없는 계정입니다.
- 봇 덕분에 테스터 혼자서도 제안 -> 수락(바로 참가 확정) -> 결과 입력 -> 랭킹 변화까지 체험할 수 있습니다. 반응 확률과 시각은 [scripts/seed/README.md](scripts/seed/README.md)의 "시드 플레이어 봇"에 있습니다.
- 끄기: Supabase 대시보드 SQL Editor에서 `select cron.unschedule('rallit-mock-bot');`(봇), `select cron.unschedule('rallit-refresh-mock-data');`(자동 갱신), `select cron.unschedule('rallit-cron-log-cleanup');`(실행 기록 정리)
- 다시 켜기, 상태 확인, 지우기: [scripts/seed/README.md](scripts/seed/README.md)

아래 세 작업은 실제 사용자 매치에도 필요합니다. 봇이나 자동 갱신을 꺼도 켜 둡니다.

| 작업                         | 주기      | 하는 일                                                            |
| ---------------------------- | --------- | ------------------------------------------------------------------ |
| `rallit-settle-matches`      | 5분마다   | 모집 마감 알림, 인원 미달 매치의 자동 진행과 자동 취소             |
| `rallit-confirm-match-games` | 10분마다  | 결과 기록 요청 알림, 입력 기간이 지난 매치의 결과 확정과 점수 반영 |
| `rallit-match-reminder`      | 매시 10분 | 경기 전날 알림                                                     |

### 실험용 DB 테스트 계정

실험용 DB에는 화면을 시험하는 이메일·비밀번호 로그인 계정(`qa-tester@test.rallit.invalid` 등 5개, 닉네임 김테스트·이테스트·박테스트·최테스트·정테스트)이 있습니다. 비밀번호는 관리자에게 받습니다. 운영 DB에는 없습니다.

### 개인정보

플레이어 탭이 생기면서 로그인한 다른 사용자에게 새로 보이는 정보가 있습니다.

| 정보                                                  | 보이는 곳                                   |
| ----------------------------------------------------- | ------------------------------------------- |
| 닉네임, NTRP, 구력(테니스 시작 연월로 계산)           | 플레이어 카드, 프로필, 순위표               |
| 성별, 연령대                                          | 플레이어 프로필, 동성 매치·선호 나이대 조건 |
| 활동 지역, 선호 시간대, 선호 경기 방식                | 플레이어 프로필, 나와 맞는 플레이어         |
| 경기 제안 받기 여부                                   | 플레이어 카드([경기 제안] 켜짐·꺼짐)        |
| 경기 기록 (전적, 승률, 최근 경기, 랭킹 포인트와 순위) | 플레이어 프로필, 순위표                     |

성별과 연령대는 Figma 프로필 카드와 동성 매치 조건 때문에 공개 프로필(`player_profiles`)에도 복사해 둡니다. 관심 플레이어 목록(`player_follows`)과 앱 안 알림(`notifications`)은 본인에게만 보입니다. 프로필 사진과 예약 캡처 사진은 저장하지 않습니다. 환불 계좌(예금주, 은행, 계좌번호)는 앱을 연 동안 브라우저 메모리에만 있고 저장하지 않습니다. 실사용자를 받기 전에 참여자에게 안내한 개인정보 안내문에 위 내용을 더해야 합니다.

### 디자인 토큰 요청

맞는 디자인 토큰이 없어 가장 가까운 토큰으로 대신한 곳입니다. 디자이너에게 토큰이나 컴포넌트 변형 추가를 요청할 일입니다.

| 위치                                                            | 시안              | 지금 쓰는 것                                                     |
| --------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------- |
| [소셜 \| 랭킹] 세그먼트 바탕                                    | 회색 바탕         | `bg-state-hover` (상태 토큰)                                     |
| neutral 배지 글자 (거절됨, 기한 만료, 패, 호스트, 수락 대기 등) | 진한 회색 글자    | 디자인 시스템 Badge `neutral`의 올리브색(`text-fg-brand-strong`) |
| 결과 확인·수정 요청의 스코어판 큰 숫자                          | 약 36px 굵은 숫자 | 가장 큰 타이포그래피 `typography-title-bold`                     |
| 토스트                                                          | 긴 문구           | 디자인 시스템 Toast가 한 줄이라 문구를 짧게 씀                   |

## 소셜 로그인 설정

첫 화면(`/`)의 카카오·구글 로그인은 Supabase Auth로 동작합니다.

- Supabase를 연결하지 않으면 버튼을 눌렀을 때 실제 로그인 없이 목 사용자로 온보딩까지 진행합니다. 새로고침하면 로그아웃 상태로 돌아갑니다.
- 처음 로그인한 사람은 Supabase에 계정이 생기고, `profiles` 테이블에 기본 닉네임(꾸밈말 + 이름 + 숫자 3자리, 예: "너그러운테니스공123")이 담긴 행이 자동으로 만들어집니다. 이것이 회원가입입니다.
- 온보딩은 3단계(기본 프로필, 실력, 선호하는 매칭)입니다. 마지막 단계에서 "완료"를 누르면 선호 조건이 `player_profiles`에, 나머지 값이 `profiles`에 저장되고 경기 제안 받기가 켜집니다.
- 프로필 사진은 미리보기만 하고 저장하지 않습니다.

실제 소셜 로그인을 쓰려면 Supabase 대시보드에서 다음을 설정합니다.

1. Authentication > URL Configuration
   - Site URL: 배포 주소 (예: `https://rallit-prototype.vercel.app`)
   - Redirect URLs: `http://localhost:3002/**`와 배포 주소 뒤에 `/**`를 붙인 주소
   - 여기에 없는 주소로는 로그인 뒤에 돌아오지 못합니다.
2. Authentication > Sign In / Providers에서 Kakao와 Google을 켭니다.
   - 각 항목을 펼치면 나오는 Callback URL(`https://<프로젝트>.supabase.co/auth/v1/callback`)을 카카오·구글 개발자 콘솔에 등록합니다.
   - 카카오: [Kakao Developers](https://developers.kakao.com)에서 앱을 만들고 REST API 키와 Client Secret을 넣습니다. 이메일 동의 항목은 비즈 앱만 쓸 수 있으므로, 비즈 앱이 아니면 Supabase의 Kakao 설정에서 "Allow users without an email"을 켭니다.
   - 구글: [Google Cloud Console](https://console.cloud.google.com)에서 OAuth 클라이언트(웹 애플리케이션)를 만들고 Client ID와 Client Secret을 넣습니다.
   - 자세한 순서: [Supabase Kakao 문서](https://supabase.com/docs/guides/auth/social-sign-in/auth-kakao), [Supabase Google 문서](https://supabase.com/docs/guides/auth/social-login/auth-google)

설정하지 않은 버튼을 누르면 로그인 화면에 "아직 Supabase에 설정되지 않았어요"라고 안내합니다.

온보딩을 처음부터 다시 시험하려면 Authentication > Users에서 해당 사용자를 지웁니다. 프로필 행도 함께 지워집니다.

## 배포

Vercel로 배포합니다.

- `main`에 합쳐지면 https://beta.rallit.co.kr 에 자동으로 배포됩니다. 실제 사용자가 쓰는 주소입니다.
- PR을 만들면 미리보기 주소가 따로 생깁니다. 미리보기는 실험용 DB를 씁니다.
- Vercel 환경변수: production에는 운영 DB 값, preview에는 실험용 DB 값이 들어 있습니다.

`vercel.json`은 새로고침해도 화면 경로가 유지되도록 모든 경로를 `index.html`로 보냅니다.

## 디자인 시스템

`src/design-system/`은 Rallit-FE 컴포넌트를 각색해 가져온 폴더입니다. 기준 커밋과 동기화 방법은 [src/design-system/README.md](src/design-system/README.md)에 있습니다.
