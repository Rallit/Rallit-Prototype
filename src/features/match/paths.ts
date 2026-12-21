import { MATCH_STATUS_PATH } from "@/features/player/paths";

// 매치 현황 탭 안의 화면 경로입니다.

/** MCH-01-02 참여 대기 전체보기 */
export const MATCH_WAITING_PATH = `${MATCH_STATUS_PATH}/waiting`;

/** HOME-02-01 매치 상세 */
export const MATCH_DETAIL_ROUTE = `${MATCH_STATUS_PATH}/:matchId`;
/** HOME-03 매치 열기(코트 등록) */
export const MATCH_CREATE_PATH = `${MATCH_STATUS_PATH}/new`;
/** HOME-04-01/02 매치 열기(매치 정보) */
export const MATCH_CREATE_INFO_PATH = `${MATCH_STATUS_PATH}/new/info`;
/** HOME-04-03 매치 열기 완료 */
export const MATCH_OPENED_ROUTE = `${MATCH_STATUS_PATH}/:matchId/opened`;
/** MCH-02 내가 연 매치(참가 신청자 관리) */
export const MATCH_MANAGE_ROUTE = `${MATCH_STATUS_PATH}/:matchId/manage`;
/** MCH-03, MCH-04-05 내 신청 현황(수락 대기, 참가 확정, 취소 안내) */
export const MATCH_PROGRESS_ROUTE = `${MATCH_STATUS_PATH}/:matchId/status`;

export function matchDetailPath(matchId: string) {
  return `${MATCH_STATUS_PATH}/${matchId}`;
}

export function matchOpenedPath(matchId: string) {
  return `${MATCH_STATUS_PATH}/${matchId}/opened`;
}

export function matchManagePath(matchId: string) {
  return `${MATCH_STATUS_PATH}/${matchId}/manage`;
}

export function matchProgressPath(matchId: string) {
  return `${MATCH_STATUS_PATH}/${matchId}/status`;
}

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
