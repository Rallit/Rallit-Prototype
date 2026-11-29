import { lazy, type ReactNode } from "react";
import { Navigate } from "react-router";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import {
  AUTH_CALLBACK_PATH,
  LOGIN_PATH,
  ONBOARDING_INTRO_PATH,
  ONBOARDING_PATH,
  SERVICE_HOME_PATH,
} from "@/features/auth/paths";
import {
  MATCHING_PLAYERS_PATH,
  MATCH_STATUS_PATH,
  MY_PATH,
  PLAYER_PROFILE_ROUTE,
  PLAYER_RANKING_PATH,
  PLAYER_SOCIAL_PATH,
  PROFILE_SETUP_PATH,
  PROPOSE_ROUTE,
  RECEIVED_PROPOSAL_ROUTE,
} from "@/features/player/paths";
import { RANKING_FIND_PATH } from "@/features/ranking/paths";
import {
  MATCH_WAITING_PATH,
  RANKING_CHANGE_ROUTE,
  RESULT_CONFIRM_ROUTE,
  RESULT_CORRECTION_ROUTE,
  RESULT_DISPUTE_ROUTE,
  RESULT_INPUT_ROUTE,
} from "@/features/match/paths";

// 화면(src/pages)은 lazy로 불러옵니다. 화면별로 파일이 나뉘어 첫 화면이 빨리 뜹니다.
const AuthCallbackPage = lazy(() => import("@/pages/AuthCallbackPage"));
const DesignSystemPage = lazy(() => import("@/pages/DesignSystemPage"));
const ExampleMatchCreatePage = lazy(
  () => import("@/pages/ExampleMatchCreatePage"),
);
const ExampleMatchListPage = lazy(() => import("@/pages/ExampleMatchListPage"));
const HomePage = lazy(() => import("@/pages/HomePage"));
const LoginPage = lazy(() => import("@/pages/LoginPage"));
const MatchingPlayersPage = lazy(() => import("@/pages/MatchingPlayersPage"));
const MatchStatusPage = lazy(() => import("@/pages/MatchStatusPage"));
const MatchWaitingPage = lazy(() => import("@/pages/MatchWaitingPage"));
const MyPage = lazy(() => import("@/pages/MyPage"));
const OnboardingIntroPage = lazy(() => import("@/pages/OnboardingIntroPage"));
const OnboardingPage = lazy(() => import("@/pages/OnboardingPage"));
const PlayerProfilePage = lazy(() => import("@/pages/PlayerProfilePage"));
const PlayerRankingPage = lazy(() => import("@/pages/PlayerRankingPage"));
const PlayerSocialPage = lazy(() => import("@/pages/PlayerSocialPage"));
const ProfileSetupPage = lazy(() => import("@/pages/ProfileSetupPage"));
const RankingChangePage = lazy(() => import("@/pages/RankingChangePage"));
const RankingFindPage = lazy(() => import("@/pages/RankingFindPage"));
const ProposeMatchPage = lazy(() => import("@/pages/ProposeMatchPage"));
const ReceivedProposalPage = lazy(() => import("@/pages/ReceivedProposalPage"));
const ResultConfirmPage = lazy(() => import("@/pages/ResultConfirmPage"));
const ResultCorrectionPage = lazy(() => import("@/pages/ResultCorrectionPage"));
const ResultDisputePage = lazy(() => import("@/pages/ResultDisputePage"));
const ResultInputPage = lazy(() => import("@/pages/ResultInputPage"));

export type PrototypeRoute = {
  path: string;
  element: ReactNode;
  /** 홈 목록에 보여 줄 이름입니다. 없으면 홈 목록에 나오지 않습니다. */
  title?: string;
  description?: string;
};

// 새 화면을 만들면 위에 lazy 한 줄, 아래 목록에 한 줄을 추가합니다.
// title을 적으면 프로토타입 목록(/)에도 나옵니다.
export const routes: PrototypeRoute[] = [
  {
    path: "/design-system",
    element: <DesignSystemPage />,
    title: "디자인 시스템",
    description: "쓸 수 있는 색상, 타이포그래피, 컴포넌트 모음",
  },
  {
    path: LOGIN_PATH,
    element: <LoginPage />,
    title: "로그인·온보딩",
    description: "Rallit-FE의 소셜 로그인, 가입, 온보딩 2단계까지",
  },
  {
    path: AUTH_CALLBACK_PATH,
    element: <AuthCallbackPage />,
  },
  {
    path: ONBOARDING_INTRO_PATH,
    element: (
      <ProtectedRoute onboarding="pending">
        <OnboardingIntroPage />
      </ProtectedRoute>
    ),
  },
  {
    path: ONBOARDING_PATH,
    element: (
      <ProtectedRoute>
        <OnboardingPage />
      </ProtectedRoute>
    ),
  },
  {
    path: SERVICE_HOME_PATH,
    element: (
      <ProtectedRoute onboarding="completed">
        <HomePage />
      </ProtectedRoute>
    ),
  },
  // 플레이어 탭과 하단 탭 화면. 로그인과 온보딩을 마친 사용자만 봅니다.
  {
    path: PLAYER_SOCIAL_PATH,
    element: (
      <ProtectedRoute onboarding="completed">
        <PlayerSocialPage />
      </ProtectedRoute>
    ),
    title: "플레이어 탭 (소셜)",
    description:
      "받은·보낸 제안, 함께 친 사람, 나와 맞는 플레이어, 프로필과 경기 제안 (로그인 필요)",
  },
  {
    path: PLAYER_RANKING_PATH,
    element: (
      <ProtectedRoute onboarding="completed">
        <PlayerRankingPage />
      </ProtectedRoute>
    ),
    title: "플레이어 랭킹",
    description: "이번 주·이번 달 순위, 랭킹 매치 상대 찾기 (로그인 필요)",
  },
  {
    path: RANKING_FIND_PATH,
    element: (
      <ProtectedRoute onboarding="completed">
        <RankingFindPage />
      </ProtectedRoute>
    ),
  },
  {
    path: PROFILE_SETUP_PATH,
    element: (
      <ProtectedRoute onboarding="completed">
        <ProfileSetupPage />
      </ProtectedRoute>
    ),
  },
  {
    path: MATCHING_PLAYERS_PATH,
    element: (
      <ProtectedRoute onboarding="completed">
        <MatchingPlayersPage />
      </ProtectedRoute>
    ),
  },
  {
    path: PLAYER_PROFILE_ROUTE,
    element: (
      <ProtectedRoute onboarding="completed">
        <PlayerProfilePage />
      </ProtectedRoute>
    ),
  },
  {
    path: PROPOSE_ROUTE,
    element: (
      <ProtectedRoute onboarding="completed">
        <ProposeMatchPage />
      </ProtectedRoute>
    ),
  },
  {
    path: RECEIVED_PROPOSAL_ROUTE,
    element: (
      <ProtectedRoute onboarding="completed">
        <ReceivedProposalPage />
      </ProtectedRoute>
    ),
  },
  {
    path: MATCH_STATUS_PATH,
    element: (
      <ProtectedRoute onboarding="completed">
        <MatchStatusPage />
      </ProtectedRoute>
    ),
    title: "매치 현황",
    description:
      "참여 대기와 입금, 내 매치, 결과 입력·확인·이의 제기와 랭킹 변화 (로그인 필요)",
  },
  {
    path: MATCH_WAITING_PATH,
    element: (
      <ProtectedRoute onboarding="completed">
        <MatchWaitingPage />
      </ProtectedRoute>
    ),
  },
  ...(
    [
      [RESULT_INPUT_ROUTE, <ResultInputPage key="input" />],
      [RESULT_CONFIRM_ROUTE, <ResultConfirmPage key="confirm" />],
      [RESULT_DISPUTE_ROUTE, <ResultDisputePage key="dispute" />],
      [RESULT_CORRECTION_ROUTE, <ResultCorrectionPage key="correction" />],
      [RANKING_CHANGE_ROUTE, <RankingChangePage key="ranking-change" />],
    ] as const
  ).map(([path, page]) => ({
    path,
    element: <ProtectedRoute onboarding="completed">{page}</ProtectedRoute>,
  })),
  {
    path: MY_PATH,
    element: (
      <ProtectedRoute onboarding="completed">
        <MyPage />
      </ProtectedRoute>
    ),
  },
  {
    // 예전 목 데이터 랭킹 화면 주소는 플레이어 랭킹으로 보냅니다.
    path: "/ranking",
    element: <Navigate to={PLAYER_RANKING_PATH} replace />,
  },
  {
    path: "/examples/matches",
    element: <ExampleMatchListPage />,
    title: "예시: 매치 목록",
    description: "Supabase 데이터를 읽고 쓰는 화면 예시",
  },
  {
    path: "/examples/matches/new",
    element: <ExampleMatchCreatePage />,
  },
];
