import { lazy, type ReactNode } from "react";
import { Navigate } from "react-router";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import {
  AUTH_CALLBACK_PATH,
  LANDING_PATH,
  LEGACY_LOGIN_PATH,
  ONBOARDING_INTRO_PATH,
  ONBOARDING_PATH,
  SERVICE_HOME_PATH,
} from "@/features/auth/paths";
import {
  FINISHED_MATCHES_PATH,
  MATCH_CREATE_INFO_PATH,
  MATCH_CREATE_PATH,
  MATCH_DETAIL_ROUTE,
  MATCH_MANAGE_ROUTE,
  MATCH_OPENED_ROUTE,
  MATCH_PROGRESS_ROUTE,
  MATCH_WAITING_PATH,
  RANKING_CHANGE_ROUTE,
  RESULT_CONFIRM_ROUTE,
  RESULT_CORRECTION_ROUTE,
  RESULT_DISPUTE_ROUTE,
  RESULT_INPUT_ROUTE,
} from "@/features/match/paths";
import {
  MY_MATCHES_PATH,
  MY_MATCH_DETAIL_ROUTE,
  MY_PROFILE_EDIT_PATH,
  MY_PROFILE_PATH,
  MY_REFUNDS_PATH,
  MY_REFUND_ACCOUNT_PATH,
  MY_SETTINGS_PATH,
} from "@/features/my/paths";
import { NOTIFICATIONS_PATH } from "@/features/notification/paths";
import {
  MATCHING_PLAYERS_PATH,
  MATCH_STATUS_PATH,
  MY_PATH,
  PLAYER_PROFILE_ROUTE,
  PLAYER_RANKING_PATH,
  PLAYER_SOCIAL_PATH,
  PROFILE_SETUP_PATH,
  PROPOSE_ROUTE,
  RECEIVED_PROPOSALS_PATH,
  RECEIVED_PROPOSAL_ROUTE,
  SENT_PROPOSALS_PATH,
} from "@/features/player/paths";
import {
  FOLLOWING_PLAYERS_PATH,
  RANKING_FIND_PATH,
} from "@/features/ranking/paths";

// 화면(src/pages)은 lazy로 불러옵니다. 화면별로 파일이 나뉘어 첫 화면이 빨리 뜹니다.
const AuthCallbackPage = lazy(() => import("@/pages/AuthCallbackPage"));
const DesignSystemPage = lazy(() => import("@/pages/DesignSystemPage"));
const FinishedMatchesPage = lazy(() => import("@/pages/FinishedMatchesPage"));
const FollowingPlayersPage = lazy(() => import("@/pages/FollowingPlayersPage"));
const HomePage = lazy(() => import("@/pages/HomePage"));
const LandingPage = lazy(() => import("@/pages/LandingPage"));
const MatchCreateInfoPage = lazy(() => import("@/pages/MatchCreateInfoPage"));
const MatchCreatePage = lazy(() => import("@/pages/MatchCreatePage"));
const MatchDetailPage = lazy(() => import("@/pages/MatchDetailPage"));
const MatchManagePage = lazy(() => import("@/pages/MatchManagePage"));
const MatchOpenedPage = lazy(() => import("@/pages/MatchOpenedPage"));
const MatchProgressPage = lazy(() => import("@/pages/MatchProgressPage"));
const MatchStatusPage = lazy(() => import("@/pages/MatchStatusPage"));
const MatchWaitingPage = lazy(() => import("@/pages/MatchWaitingPage"));
const MatchingPlayersPage = lazy(() => import("@/pages/MatchingPlayersPage"));
const MyPage = lazy(() => import("@/pages/MyPage"));
const MyProfileEditPage = lazy(() => import("@/pages/MyProfileEditPage"));
const NotificationsPage = lazy(() => import("@/pages/NotificationsPage"));
const OnboardingIntroPage = lazy(() => import("@/pages/OnboardingIntroPage"));
const OnboardingPage = lazy(() => import("@/pages/OnboardingPage"));
const PastMatchDetailPage = lazy(() => import("@/pages/PastMatchDetailPage"));
const PastMatchesPage = lazy(() => import("@/pages/PastMatchesPage"));
const PlayerProfilePage = lazy(() => import("@/pages/PlayerProfilePage"));
const PlayerRankingPage = lazy(() => import("@/pages/PlayerRankingPage"));
const PlayerSocialPage = lazy(() => import("@/pages/PlayerSocialPage"));
const ProposeMatchPage = lazy(() => import("@/pages/ProposeMatchPage"));
const RankingChangePage = lazy(() => import("@/pages/RankingChangePage"));
const RankingFindPage = lazy(() => import("@/pages/RankingFindPage"));
const ReceivedProposalPage = lazy(() => import("@/pages/ReceivedProposalPage"));
const ReceivedProposalsPage = lazy(
  () => import("@/pages/ReceivedProposalsPage"),
);
const RefundAccountPage = lazy(() => import("@/pages/RefundAccountPage"));
const RefundsPage = lazy(() => import("@/pages/RefundsPage"));
const ResultConfirmPage = lazy(() => import("@/pages/ResultConfirmPage"));
const ResultCorrectionPage = lazy(() => import("@/pages/ResultCorrectionPage"));
const ResultDisputePage = lazy(() => import("@/pages/ResultDisputePage"));
const ResultInputPage = lazy(() => import("@/pages/ResultInputPage"));
const SentProposalsPage = lazy(() => import("@/pages/SentProposalsPage"));
const SettingsPage = lazy(() => import("@/pages/SettingsPage"));

export type AppRoute = {
  path: string;
  element: ReactNode;
};

// 로그인과 온보딩을 마친 사용자만 볼 화면입니다.
// 새 화면을 만들면 위에 lazy 한 줄, 아래 목록에 [경로, 화면] 한 줄을 추가합니다.
// react-router는 /matches/new처럼 고정된 경로를 /matches/:matchId보다 먼저 맞춥니다.
const serviceRoutes: [string, ReactNode][] = [
  // 홈 탭
  [SERVICE_HOME_PATH, <HomePage key="home" />],
  [NOTIFICATIONS_PATH, <NotificationsPage key="notifications" />],
  [FINISHED_MATCHES_PATH, <FinishedMatchesPage key="finished-matches" />],
  [MATCH_DETAIL_ROUTE, <MatchDetailPage key="match-detail" />],
  [MATCH_CREATE_PATH, <MatchCreatePage key="match-create" />],
  [MATCH_CREATE_INFO_PATH, <MatchCreateInfoPage key="match-create-info" />],
  [MATCH_OPENED_ROUTE, <MatchOpenedPage key="match-opened" />],
  // 플레이어 탭
  [PLAYER_SOCIAL_PATH, <PlayerSocialPage key="social" />],
  [RECEIVED_PROPOSALS_PATH, <ReceivedProposalsPage key="received" />],
  [SENT_PROPOSALS_PATH, <SentProposalsPage key="sent" />],
  [RECEIVED_PROPOSAL_ROUTE, <ReceivedProposalPage key="received-one" />],
  [MATCHING_PLAYERS_PATH, <MatchingPlayersPage key="matching" />],
  [PLAYER_PROFILE_ROUTE, <PlayerProfilePage key="player-profile" />],
  [PROPOSE_ROUTE, <ProposeMatchPage key="propose" />],
  [PLAYER_RANKING_PATH, <PlayerRankingPage key="ranking" />],
  [RANKING_FIND_PATH, <RankingFindPage key="ranking-find" />],
  [FOLLOWING_PLAYERS_PATH, <FollowingPlayersPage key="following" />],
  // 매치 현황 탭
  [MATCH_STATUS_PATH, <MatchStatusPage key="status" />],
  [MATCH_WAITING_PATH, <MatchWaitingPage key="waiting" />],
  [MATCH_MANAGE_ROUTE, <MatchManagePage key="manage" />],
  [MATCH_PROGRESS_ROUTE, <MatchProgressPage key="progress" />],
  [RESULT_INPUT_ROUTE, <ResultInputPage key="input" />],
  [RESULT_CONFIRM_ROUTE, <ResultConfirmPage key="confirm" />],
  [RESULT_DISPUTE_ROUTE, <ResultDisputePage key="dispute" />],
  [RESULT_CORRECTION_ROUTE, <ResultCorrectionPage key="correction" />],
  [RANKING_CHANGE_ROUTE, <RankingChangePage key="ranking-change" />],
  // 마이 탭
  [MY_PATH, <MyPage key="my" />],
  [MY_PROFILE_PATH, <Navigate key="my-profile" to={MY_PATH} replace />],
  [MY_PROFILE_EDIT_PATH, <MyProfileEditPage key="my-profile-edit" />],
  [MY_SETTINGS_PATH, <SettingsPage key="settings" />],
  [MY_MATCHES_PATH, <PastMatchesPage key="past-matches" />],
  [MY_MATCH_DETAIL_ROUTE, <PastMatchDetailPage key="past-match" />],
  [MY_REFUNDS_PATH, <RefundsPage key="refunds" />],
  [MY_REFUND_ACCOUNT_PATH, <RefundAccountPage key="refund-account" />],
];

export const routes: AppRoute[] = [
  // 첫 화면. 로그인한 사용자는 홈이나 온보딩으로 보냅니다.
  { path: LANDING_PATH, element: <LandingPage /> },
  { path: AUTH_CALLBACK_PATH, element: <AuthCallbackPage /> },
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
  ...serviceRoutes.map(([path, page]) => ({
    path,
    element: <ProtectedRoute onboarding="completed">{page}</ProtectedRoute>,
  })),
  // 디자인 토큰과 컴포넌트 모음. 서비스 화면에서는 링크하지 않습니다.
  { path: "/design-system", element: <DesignSystemPage /> },
  // 예전 주소는 새 화면으로 보냅니다.
  {
    path: LEGACY_LOGIN_PATH,
    element: <Navigate to={LANDING_PATH} replace />,
  },
  {
    path: PROFILE_SETUP_PATH,
    element: <Navigate to={PLAYER_SOCIAL_PATH} replace />,
  },
  { path: "/ranking", element: <Navigate to={PLAYER_RANKING_PATH} replace /> },
  {
    path: "/examples/*",
    element: <Navigate to={SERVICE_HOME_PATH} replace />,
  },
];
