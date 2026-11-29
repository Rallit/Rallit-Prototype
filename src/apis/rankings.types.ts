// 플레이어 탭 랭킹 타입입니다. DB와의 변환은 rankings.ts에서 합니다.

/** 이번 주(서울 시간 월요일 00:00 시작), 이번 달(1일 00:00 시작) */
export type PlayerRankingPeriod = "WEEK" | "MONTH";

/** 포인트 기록의 결과: 승리, 패배, 기권승, 기권패, 노쇼, 일반·랠리 매치 참여 */
export type PointOutcome =
  "WIN" | "LOSS" | "RETIRE_WIN" | "RETIRE_LOSS" | "NO_SHOW" | "PARTICIPATION";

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

/** 랭킹 변화 화면: 한 경기로 받은 포인트와 그 주의 반영 전후 순위 */
export type RankingChange = {
  matchId: string;
  outcome: PointOutcome;
  basePoints: number;
  upsetBonus: number;
  points: number;
  capped: boolean;
  bonusBasis: "RANK" | "NTRP" | null;
  /** 이변 보너스 계산에 쓴 상대 순위(복식은 평균). 경기 날 기준 */
  opponentRankAtMatch: number | null;
  opponentNtrpAtMatch: number | null;
  opponentNicknames: string[];
  myGames: number[] | null;
  opponentGames: number[] | null;
  /** 그 경기가 있는 주 */
  periodStart: string;
  periodEnd: string;
  pointsBefore: number;
  pointsAfter: number;
  /** 이 경기 전에 그 주 기록이 없었으면 null */
  rankBefore: number | null;
  rankAfter: number | null;
  matchesInPeriod: number;
};
