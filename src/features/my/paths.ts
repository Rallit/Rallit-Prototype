import { MY_PATH } from "@/features/player/paths";

// 마이 탭 안의 화면 경로입니다.

/** MY-01-02 내 프로필 */
export const MY_PROFILE_PATH = `${MY_PATH}/profile`;
/** MY-01-03 프로필 수정 */
export const MY_PROFILE_EDIT_PATH = `${MY_PATH}/profile/edit`;
/** MY-01-04 설정 */
export const MY_SETTINGS_PATH = `${MY_PATH}/settings`;
/** MY-02-01 지난 매치 */
export const MY_MATCHES_PATH = `${MY_PATH}/matches`;
/** MY-02-02 지난 매치 상세 */
export const MY_MATCH_DETAIL_ROUTE = `${MY_PATH}/matches/:matchId`;

export function myMatchDetailPath(matchId: string) {
  return `${MY_PATH}/matches/${matchId}`;
}

/** 지난 매치 목록을 필터를 골라 엽니다. 예: 호스팅한 매치는 myMatchesPath("host") */
export function myMatchesPath(filter?: "finished" | "canceled" | "host") {
  return filter ? `${MY_MATCHES_PATH}?filter=${filter}` : MY_MATCHES_PATH;
}
