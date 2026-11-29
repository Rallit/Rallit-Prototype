// 플레이어 탭 DB 함수(RPC)가 던지는 오류 코드입니다.
// 오류의 message는 화면에 그대로 보여 줄 수 있는 한국어 문구이고, code로 흐름을 나눕니다.
// 예: 프로필 미완성(RL001)이면 프로필 완성 화면으로 보냅니다.
// 코드 목록은 supabase/migrations/20261129230100_create_player_tab_functions.sql 머리말과 같습니다.

export const RPC_ERROR = {
  /** 경기를 제안하려면 먼저 프로필을 완성해야 함 */
  PROFILE_INCOMPLETE: "RL001",
  /** 정원이 참 */
  MATCH_FULL: "RL002",
  /** 응답·입금·입력 기한이 지남 */
  DEADLINE_PASSED: "RL003",
  /** 지금 상태에서 할 수 없음 */
  INVALID_STATE: "RL004",
  /** 권한 없음 */
  NOT_ALLOWED: "RL005",
  /** 입력값 오류 */
  INVALID_INPUT: "RL006",
  /** 중복 (응답 대기 제안이 이미 있음, 이미 신청함 등) */
  DUPLICATE: "RL007",
  /** 결과가 이미 입력됨 (결과 확인 화면으로 보냄) */
  RESULT_ALREADY_SUBMITTED: "RL008",
} as const;

export type RpcErrorCode = (typeof RPC_ERROR)[keyof typeof RPC_ERROR];

/** apis 함수가 던진 오류가 이 코드인지 확인합니다. */
export function hasRpcErrorCode(error: unknown, code: RpcErrorCode) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}
