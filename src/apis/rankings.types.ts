// 플레이어 탭 랭킹 타입입니다. DB와의 변환은 rankings.ts에서 합니다.

/** 이번 주(서울 시간 월요일 00:00 시작), 이번 달(1일 00:00 시작) */
export type PlayerRankingPeriod = "WEEK" | "MONTH";

/** 포인트 기록의 결과: 승리, 패배, 기권승, 기권패, 노쇼, 일반·랠리 매치 참여 */
export type PointOutcome =
  | "WIN"
  | "DRAW"
  | "LOSS"
  | "RETIRE_WIN"
  | "RETIRE_LOSS"
  | "NO_SHOW"
  | "PARTICIPATION";

/** 순위표 한 줄입니다. 기간 안에 경기가 없는 사람은 나오지 않습니다. */
export type PlayerRankingRow = {
  userId: string;
  nickname: string;
  ntrp: string | null;
  tennisStartedOn: string | null;
  points: number;
  wins: number;
  losses: number;
  /** 참여 경기 수 (일반·랠리 매치 포함) */
  matches: number;
  /** 포인트순 순위. 동점이면 참여 경기 수, 그 포인트에 먼저 도달한 순 */
  pointsRank: number;
  /** 참여순 순위 */
  participationRank: number;
  /** 지난 기간 같은 시점 대비 포인트순 순위 변동. 양수면 올라감, 비교할 순위가 없으면 null */
  rankChange: number | null;
  isMe: boolean;
  periodStart: string;
  periodEnd: string;
};
