import type { HomeFilter } from "@/apis/home.types";

// 매치 상세 같은 다른 화면에 갔다가 홈으로 돌아왔을 때 보던 필터를 그대로 보여 주기 위한 메모리입니다.
// 조건(매치 유형, 동성만, 실력)은 DB에서 되살리지 않으므로 여기에 없으면 돌아올 때마다 풀립니다.
// 새로고침하거나 앱을 다시 열면 비워집니다.

let current: { userId: string; filter: HomeFilter } | null = null;

export function rememberHomeFilter(userId: string, filter: HomeFilter) {
  current = { userId, filter };
}

export function recallHomeFilter(userId: string): HomeFilter | null {
  return current?.userId === userId ? current.filter : null;
}
