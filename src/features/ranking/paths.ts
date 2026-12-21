import { MATCH_CREATE_PATH } from "@/features/match/paths";
import { PLAYER_RANKING_PATH } from "@/features/player/paths";

/** 랭킹 매치 상대 찾기 */
export const RANKING_FIND_PATH = `${PLAYER_RANKING_PATH}/find`;
/** 관심 플레이어 전체보기 */
export const FOLLOWING_PLAYERS_PATH = `${PLAYER_RANKING_PATH}/following`;
/** 랭킹 매치 상대 찾기의 [랭킹 매치 직접 열기]. 매치 열기 화면이 matchType=RANKING을 미리 고르게 합니다. */
export const RANKING_MATCH_CREATE_PATH = `${MATCH_CREATE_PATH}?matchType=RANKING`;
