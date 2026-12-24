import type { HomeFilter } from "@/apis/home.types";
import type { MatchCard } from "@/apis/matches.types";

// 매치 상세 같은 다른 화면에 갔다가 홈으로 돌아왔을 때 보던 필터와 목록을 그대로 보여 주기 위한 메모리입니다.
// 조건(매치 유형, 동성만, 실력)은 DB에서 되살리지 않으므로 여기에 없으면 돌아올 때마다 풀립니다.
// 새로고침하거나 앱을 다시 열면 비워집니다.

let current: { userId: string; filter: HomeFilter } | null = null;

export function rememberHomeFilter(userId: string, filter: HomeFilter) {
  current = { userId, filter };
}

export function recallHomeFilter(userId: string): HomeFilter | null {
  return current?.userId === userId ? current.filter : null;
}

/** 이보다 오래된 목록은 자리가 찼거나 마감됐을 수 있어 다시 불러옵니다. */
const LIST_FRESH_MS = 5 * 60 * 1000;

type HomeList = { matches: MatchCard[]; hasMore: boolean };

let lastList: (HomeList & { key: string; savedAt: number }) | null = null;

export function rememberHomeList(key: string, list: HomeList) {
  lastList = { key, savedAt: Date.now(), ...list };
}

/** 뒤로 가기로 돌아왔을 때 보던 목록. 필터(key)가 다르거나 오래됐으면 null입니다. */
export function recallHomeList(key: string): HomeList | null {
  if (lastList?.key !== key) return null;
  if (Date.now() - lastList.savedAt > LIST_FRESH_MS) return null;
  return { matches: lastList.matches, hasMore: lastList.hasMore };
}
