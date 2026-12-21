import { SERVICE_HOME_PATH } from "@/features/auth/paths";

// 하단 탭 4개(홈 / 플레이어 / 매치 현황 / 마이)와 플레이어 탭 안의 화면 경로입니다.

/** 홈 탭. 온보딩을 마치면 오는 서비스 홈과 같습니다. */
export const HOME_TAB_PATH = SERVICE_HOME_PATH;
/** 플레이어 탭 > 소셜. 주고받은 제안이나 함께 친 사람이 없으면 첫 진입 화면을 보여 줍니다. */
export const PLAYER_SOCIAL_PATH = "/players";
/** 플레이어 탭 > 랭킹 */
export const PLAYER_RANKING_PATH = "/players/ranking";
export const PROFILE_SETUP_PATH = "/players/profile-setup";
export const MATCHING_PLAYERS_PATH = "/players/matching";
export const PLAYER_PROFILE_ROUTE = "/players/:userId";
/** 경기 제안 시트 */
export const PROPOSE_ROUTE = "/players/:userId/propose";
/** PLY-01-03 받은 제안 전체보기 */
export const RECEIVED_PROPOSALS_PATH = "/players/proposals/received";
/** PLY-01-04 보낸 제안 전체보기 */
export const SENT_PROPOSALS_PATH = "/players/proposals/sent";
/** 받은 제안 상세 */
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

/** 프로필 완성 화면으로 넘기는 경로 상태입니다. 끝나면 returnTo로 돌아갑니다. */
export type ProfileSetupState = { returnTo?: string };

/**
 * [경기 제안]을 눌렀을 때 갈 곳입니다.
 * 내 프로필이 미완성이면 프로필 완성 화면을 먼저 띄우고, 끝나면 제안 시트로 돌아오게 합니다.
 */
export function proposeEntry(
  myProfileCompleted: boolean,
  targetUserId: string,
  options?: { ranking?: boolean },
): { to: string; state?: ProfileSetupState } {
  const target = proposePath(targetUserId, options);
  if (myProfileCompleted) return { to: target };
  return { to: PROFILE_SETUP_PATH, state: { returnTo: target } };
}

/** 경로 상태에서 돌아갈 곳을 꺼냅니다. 앱 안의 경로만 받습니다. */
export function readReturnTo(state: unknown): string | null {
  if (typeof state !== "object" || state === null || !("returnTo" in state)) {
    return null;
  }
  const { returnTo } = state;
  return typeof returnTo === "string" && returnTo.startsWith("/")
    ? returnTo
    : null;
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

/** 수락 직후 토스트: 누르면 매치 현황으로 갑니다. */
export const ACCEPTED_TOAST: SocialToast = {
  message: "수락했어요. 매치 현황에서 입금해 주세요",
  to: MATCH_STATUS_PATH,
};
