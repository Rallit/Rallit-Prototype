import { MY_PATH } from "@/features/player/paths";

// 마이 탭 안의 화면 경로입니다.

/** 폐기한 내 프로필(MY-01-02)의 옛 주소. 마이 메인으로 넘깁니다. */
export const MY_PROFILE_PATH = `${MY_PATH}/profile`;
/** MY-01-03 프로필 수정 */
export const MY_PROFILE_EDIT_PATH = `${MY_PATH}/profile/edit`;
/** MY-01-04 설정 */
export const MY_SETTINGS_PATH = `${MY_PATH}/settings`;
/** MY-01-05 지난 매치 */
export const MY_MATCHES_PATH = `${MY_PATH}/matches`;
/** 지난 매치 상세 */
export const MY_MATCH_DETAIL_ROUTE = `${MY_PATH}/matches/:matchId`;
/** MY-01-06 환불 관리 */
export const MY_REFUNDS_PATH = `${MY_PATH}/refunds`;
/** MY-01-07 계좌 수정 */
export const MY_REFUND_ACCOUNT_PATH = `${MY_PATH}/refunds/account`;

export function myMatchDetailPath(matchId: string) {
  return `${MY_PATH}/matches/${matchId}`;
}
