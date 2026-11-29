import type {
  PlayerRankingPeriod,
  PlayerRankingRow,
} from "@/apis/rankings.types";
import { seoulDate } from "@/features/player/format";

// 랭킹 화면의 기간 문구, 순위표에 보여 줄 줄, 다음 순위까지 포인트를 계산합니다.
// 주는 서울 시간 월요일 00:00, 달은 1일 00:00에 시작합니다(DB와 같은 기준).

const DAY = 24 * 60 * 60 * 1000;
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

export const periodLabels: Record<PlayerRankingPeriod, string> = {
  WEEK: "이번 주",
  MONTH: "이번 달",
};

/** "주" / "달" */
export const periodUnits: Record<PlayerRankingPeriod, string> = {
  WEEK: "주",
  MONTH: "달",
};

type CalendarDay = { year: number; month: number; day: number };

function toUtcDays({ year, month, day }: CalendarDay) {
  return Date.UTC(year, month - 1, day) / DAY;
}

function fromUtcDays(days: number): CalendarDay & { weekday: string } {
  const date = new Date(days * DAY);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    weekday: WEEKDAYS[date.getUTCDay()],
  };
}

/**
 * 이번 기간의 첫날과 마지막 날, 남은 날(오늘 포함).
 * 예: 월요일에 이번 주를 보면 "11.30(월) ~ 12.6(일) · 7일 남음"
 */
export function periodInfo(period: PlayerRankingPeriod, now = new Date()) {
  const today = seoulDate(now);
  const todayDays = toUtcDays(today);
  let startDays: number;
  let endDays: number;
  if (period === "WEEK") {
    const weekdayIndex = WEEKDAYS.indexOf(today.weekday);
    startDays = todayDays - ((weekdayIndex + 6) % 7);
    endDays = startDays + 6;
  } else {
    startDays = toUtcDays({ ...today, day: 1 });
    endDays =
      toUtcDays({
        year: today.month === 12 ? today.year + 1 : today.year,
        month: today.month === 12 ? 1 : today.month + 1,
        day: 1,
      }) - 1;
  }
  const start = fromUtcDays(startDays);
  const end = fromUtcDays(endDays);
  const remainingDays = endDays - todayDays + 1;
  const format = (day: ReturnType<typeof fromUtcDays>) =>
    `${day.month}.${day.day}(${day.weekday})`;
  return {
    rangeLabel: `${format(start)} ~ ${format(end)}`,
    remainingLabel: `${remainingDays}일 남음`,
  };
}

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

export function rankOf(row: PlayerRankingRow, sort: RankingSort) {
  return sort === "POINTS" ? row.pointsRank : row.participationRank;
}

export function sortRows(rows: PlayerRankingRow[], sort: RankingSort) {
  return [...rows].sort((a, b) => rankOf(a, sort) - rankOf(b, sort));
}

/** 순위표 한 칸: 줄 또는 생략 구분선 */
export type RankingTableItem =
  { kind: "row"; row: PlayerRankingRow } | { kind: "gap"; key: string };

const TOP_COUNT = 4;

/**
 * 상위권(1~4위)과 내 주변(내 앞뒤 한 명)만 보여 주고, 사이가 떨어져 있으면 생략 구분선을 넣습니다.
 * expanded면 모두 보여 줍니다.
 */
export function rankingTableItems(
  rows: PlayerRankingRow[],
  sort: RankingSort,
  expanded: boolean,
): RankingTableItem[] {
  const sorted = sortRows(rows, sort);
  if (expanded) return sorted.map((row) => ({ kind: "row", row }));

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

/** 바로 위 순위와의 포인트 차이. 1위면 null */
export function pointsToNextRank(
  rows: PlayerRankingRow[],
  me: PlayerRankingRow,
) {
  const above = rows.find((row) => row.pointsRank === me.pointsRank - 1);
  return above ? Math.max(above.points - me.points, 0) : null;
}

export function winRateLabel(wins: number, losses: number) {
  const games = wins + losses;
  return games === 0 ? "-" : `${Math.round((wins / games) * 100)}%`;
}
