import { MATCH_STATUS_PATH } from "@/features/player/paths";

// 매치 현황 탭 안의 화면 경로입니다.

/** 참여 대기 전체보기 */
export const MATCH_WAITING_PATH = `${MATCH_STATUS_PATH}/waiting`;

/** 결과 입력 · 결과 확인 · 결과 수정 요청 (다음 작업 PR 6에서 채웁니다) */
export const RESULT_INPUT_ROUTE = `${MATCH_STATUS_PATH}/:matchId/result`;
export const RESULT_CONFIRM_ROUTE = `${MATCH_STATUS_PATH}/:matchId/result/confirm`;
export const RESULT_CORRECTION_ROUTE = `${MATCH_STATUS_PATH}/:matchId/result/correction`;

export function resultInputPath(matchId: string) {
  return `${MATCH_STATUS_PATH}/${matchId}/result`;
}

export function resultConfirmPath(matchId: string) {
  return `${MATCH_STATUS_PATH}/${matchId}/result/confirm`;
}

export function resultCorrectionPath(matchId: string) {
  return `${MATCH_STATUS_PATH}/${matchId}/result/correction`;
}
