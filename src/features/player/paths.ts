import { SERVICE_HOME_PATH } from "@/features/auth/paths";
import type { ProposeReturnState } from "@/features/social/navigation";

// 하단 탭 4개(홈 / 플레이어 / 매치 현황 / 마이)와 플레이어 탭 안의 화면 경로입니다.

/** 홈 탭. 온보딩을 마치면 오는 서비스 홈과 같습니다. */
export const HOME_TAB_PATH = SERVICE_HOME_PATH;
/** 플레이어 탭 > 소셜 (PLY-01-01) */
export const PLAYER_SOCIAL_PATH = "/players";
/** 플레이어 탭 > 랭킹 */
export const PLAYER_RANKING_PATH = "/players/ranking";
/** 폐기한 프로필 완성 화면(PLY-04)의 옛 주소. 플레이어 탭으로 넘깁니다. */
export const PROFILE_SETUP_PATH = "/players/profile-setup";
export const MATCHING_PLAYERS_PATH = "/players/matching";
export const PLAYER_PROFILE_ROUTE = "/players/:userId";
/** 매치 제안 (PLY-02-02, 02-03) */
export const PROPOSE_ROUTE = "/players/:userId/propose";
/** PLY-01-03 받은 제안 전체보기 */
export const RECEIVED_PROPOSALS_PATH = "/players/proposals/received";
/** PLY-01-04 보낸 제안 전체보기 */
export const SENT_PROPOSALS_PATH = "/players/proposals/sent";
/** 받은 제안 상세 (PLY-03-01) */
export const RECEIVED_PROPOSAL_ROUTE = "/proposals/:proposalId";
/** 매치 현황 탭 */
export const MATCH_STATUS_PATH = "/matches";
/** 마이 탭 */
export const MY_PATH = "/my";

export function playerProfilePath(userId: string) {
  return `/players/${userId}`;
}

/** 랭킹 매치 상대 찾기에서 들어오면 ranking: true로 '랭킹 매치로 제안'을 켠 채로 엽니다. */
export function proposePath(userId: string, options?: { ranking?: boolean }) {
  return `/players/${userId}/propose${options?.ranking ? "?ranking=1" : ""}`;
}

export function receivedProposalPath(proposalId: string) {
  return `/proposals/${proposalId}`;
}

/**
 * [경기 제안]을 눌렀을 때 갈 곳입니다. 제안 전 프로필 완성 확인은 없어졌습니다(PLY-04 폐기).
 * 첫 인자는 예전 호출과 맞추려고 남겨 두었고 쓰지 않습니다.
 * returnTo에 지금 화면 경로를 넘기면, 제안을 보낸 뒤 그 화면으로 돌아가 토스트를 띄웁니다.
 */
export function proposeEntry(
  _myProfileCompleted: boolean,
  targetUserId: string,
  options?: { ranking?: boolean; returnTo?: string },
): { to: string; state?: ProposeReturnState } {
  return {
    to: proposePath(targetUserId, options),
    state: options?.returnTo ? { returnTo: options.returnTo } : undefined,
  };
}

/** 소셜 화면으로 돌아가며 띄울 토스트. to가 있으면 토스트를 눌러 그 경로로 갑니다. */
export type SocialToast = { message: string; to?: string };
export type SocialToastState = { toast: SocialToast };

export function readSocialToast(state: unknown): SocialToast | null {
  if (typeof state !== "object" || state === null || !("toast" in state)) {
    return null;
  }
  const { toast } = state;
  if (typeof toast !== "object" || toast === null || !("message" in toast)) {
    return null;
  }
  const message = typeof toast.message === "string" ? toast.message : null;
  const to =
    "to" in toast && typeof toast.to === "string" && toast.to.startsWith("/")
      ? toast.to
      : undefined;
  return message ? { message, to } : null;
}

/** 제안을 수락하고 매치 진행 화면으로 넘어가며 띄우는 토스트. 수락하면 바로 참가 확정입니다. */
export const ACCEPTED_TOAST: SocialToast = {
  message: "제안을 수락했어요. 참가가 확정됐어요",
};
