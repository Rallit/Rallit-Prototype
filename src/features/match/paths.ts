import { MATCH_STATUS_PATH } from "@/features/player/paths";

// 매치 현황 탭 안의 화면 경로입니다.

/** 참여 대기 전체보기 */
export const MATCH_WAITING_PATH = `${MATCH_STATUS_PATH}/waiting`;

/** 결과 입력 · 결과 확인 · 이의 제기 · 결과 수정 요청 받음 · 랭킹 변화 */
export const RESULT_INPUT_ROUTE = `${MATCH_STATUS_PATH}/:matchId/result`;
export const RESULT_CONFIRM_ROUTE = `${MATCH_STATUS_PATH}/:matchId/confirm`;
export const RESULT_DISPUTE_ROUTE = `${MATCH_STATUS_PATH}/:matchId/dispute`;
export const RESULT_CORRECTION_ROUTE = `${MATCH_STATUS_PATH}/:matchId/correction`;
export const RANKING_CHANGE_ROUTE = `${MATCH_STATUS_PATH}/:matchId/ranking-change`;

export function resultInputPath(matchId: string) {
  return `${MATCH_STATUS_PATH}/${matchId}/result`;
}

export function resultConfirmPath(matchId: string) {
  return `${MATCH_STATUS_PATH}/${matchId}/confirm`;
}

export function resultDisputePath(matchId: string) {
  return `${MATCH_STATUS_PATH}/${matchId}/dispute`;
}

export function resultCorrectionPath(matchId: string) {
  return `${MATCH_STATUS_PATH}/${matchId}/correction`;
}

export function rankingChangePath(matchId: string) {
  return `${MATCH_STATUS_PATH}/${matchId}/ranking-change`;
}

/** 매치 현황으로 돌아가며 띄울 토스트. 매치 현황은 readSocialToast로 읽습니다. */
export function matchStatusToast(message: string) {
  return { toast: { message } };
}
