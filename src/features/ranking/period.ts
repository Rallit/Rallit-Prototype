import type {
  PlayerRankingPeriod,
  PlayerRankingRow,
} from "@/apis/rankings.types";
import { seoulDate } from "@/features/player/format";

// 랭킹 화면(PLY-05-01)의 기간 이름, 순위표에 보여 줄 줄, 다음 순위까지 포인트를 계산합니다.
// 주는 서울 시간 월요일 00:00, 달은 1일 00:00에 시작합니다(DB와 같은 기준).

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** 순위표 기간 칩. 월간이 먼저입니다. */
export const rankingPeriods: { value: PlayerRankingPeriod; label: string }[] = [
  { value: "MONTH", label: "월간" },
  { value: "WEEK", label: "주간" },
];

/** "이번 주" / "이번 달" */
export const periodLabels: Record<PlayerRankingPeriod, string> = {
  WEEK: "이번 주",
  MONTH: "이번 달",
};

export type RankingSort = "POINTS" | "PARTICIPATION";

export const rankingSortOptions: {
  value: RankingSort;
  label: string;
  description: string;
}[] = [
  {
    value: "POINTS",
    label: "포인트순",
    description: "랭킹 포인트 높은 순",
  },
  {
    value: "PARTICIPATION",
    label: "참여순",
    description: "선택한 기간의 경기 수",
  },
];

/** 순위표에서 고른 기간과 정렬 */
export type RankingView = { period: PlayerRankingPeriod; sort: RankingSort };

/** 주소 검색값에서 고른 기간과 정렬을 읽습니다. 값이 없거나 모르는 값이면 월간, 포인트순 */
export function readRankingView(params: URLSearchParams): RankingView {
  return {
    period: params.get("period") === "week" ? "WEEK" : "MONTH",
    sort: params.get("sort") === "participation" ? "PARTICIPATION" : "POINTS",
  };
}

/** 고른 기간과 정렬을 주소 검색값에 적습니다. 기본값(월간, 포인트순)은 적지 않습니다. */
export function writeRankingView(params: URLSearchParams, view: RankingView) {
  const next = new URLSearchParams(params);
  if (view.period === "WEEK") next.set("period", "week");
  else next.delete("period");
  if (view.sort === "PARTICIPATION") next.set("sort", "participation");
  else next.delete("sort");
  return next;
}

export function rankOf(row: PlayerRankingRow, sort: RankingSort) {
  return sort === "POINTS" ? row.pointsRank : row.participationRank;
}

export function sortRows(rows: PlayerRankingRow[], sort: RankingSort) {
  return [...rows].sort((a, b) => rankOf(a, sort) - rankOf(b, sort));
}

/** 순위표 한 칸: 줄 또는 생략 구분선 */
export type RankingTableItem =
  { kind: "row"; row: PlayerRankingRow } | { kind: "gap"; key: string };

const TOP_COUNT = 3;

/**
 * 상위권(1~3위)과 내 주변(내 앞뒤 한 명)만 보여 주고, 사이가 떨어져 있으면 생략 구분선을 넣습니다.
 * (PLY-05-01 순위표: 1, 2, 3위, 구분선, 11, 12(나), 13위)
 */
export function rankingTableItems(
  rows: PlayerRankingRow[],
  sort: RankingSort,
): RankingTableItem[] {
  const sorted = sortRows(rows, sort);
  const me = sorted.find((row) => row.isMe);
  const myRank = me ? rankOf(me, sort) : null;
  const visible = sorted.filter((row) => {
    const rank = rankOf(row, sort);
    return (
      rank <= TOP_COUNT ||
      (myRank !== null && rank >= myRank - 1 && rank <= myRank + 1)
    );
  });

  const items: RankingTableItem[] = [];
  visible.forEach((row, index) => {
    const previous = visible[index - 1];
    if (previous && rankOf(row, sort) - rankOf(previous, sort) > 1) {
      items.push({ kind: "gap", key: `gap-${rankOf(row, sort)}` });
    }
    items.push({ kind: "row", row });
  });
  return items;
}

/** 이번 주 TOP 3. 포인트순 1~3위를 [2위, 1위, 3위] 시상대 순서로 돌려줍니다. 없는 자리는 null */
export function podiumRows(rows: PlayerRankingRow[]) {
  const top = sortRows(rows, "POINTS").slice(0, TOP_COUNT);
  return [top[1] ?? null, top[0] ?? null, top[2] ?? null];
}

/** 이번 주가 끝나는 일요일까지 남은 날. 예: 목요일이면 "D-3", 일요일이면 "D-day" */
export function weekEndDdayLabel(now = new Date()) {
  const weekdayIndex = WEEKDAYS.indexOf(seoulDate(now).weekday);
  const days = (7 - weekdayIndex) % 7;
  return days === 0 ? "D-day" : `D-${days}`;
}

/** 바로 위 순위와의 포인트 차이. 1위면 null */
export function pointsToNextRank(
  rows: PlayerRankingRow[],
  me: PlayerRankingRow,
) {
  const above = rows.find((row) => row.pointsRank === me.pointsRank - 1);
  return above ? Math.max(above.points - me.points, 0) : null;
}

/** 승률. 승패 기록이 없으면 "0%" */
export function winRateLabel(wins: number, losses: number) {
  const games = wins + losses;
  return games === 0 ? "0%" : `${Math.round((wins / games) * 100)}%`;
}

/** 순위 변동 표시. 올라가면 "▲1", 내려가면 "▼1", 그대로이거나 비교할 순위가 없으면 "–" */
export function rankDelta(change: number | null): {
  label: string;
  direction: "up" | "down" | "none";
} {
  if (change !== null && change > 0) {
    return { label: `▲${change}`, direction: "up" };
  }
  if (change !== null && change < 0) {
    return { label: `▼${-change}`, direction: "down" };
  }
  return { label: "–", direction: "none" };
}
