import type { PlayerStats } from "@/apis/players.types";
import type {
  PlayerRankingPeriod,
  PlayerRankingRow,
} from "@/apis/rankings.types";

// 공개 프로필(MY-01-08) 랭킹 카드의 월간·주간 숫자입니다.

export type RankingSummary = {
  /** 이 기간에 랭킹 매치가 없으면 null */
  rank: number | null;
  points: number;
  /** 지난 기간 같은 시점보다 오르내린 순위. 비교할 순위가 없으면 null */
  change: number | null;
  wins: number;
  losses: number;
  matches: number;
};

export type RankingSummaries = Record<PlayerRankingPeriod, RankingSummary>;

const emptySummary: RankingSummary = {
  rank: null,
  points: 0,
  change: null,
  wins: 0,
  losses: 0,
  matches: 0,
};

/**
 * 월간은 프로필 숫자(get_player_stats)에서, 주간은 이번 주 순위표에서 그 사람 줄을 찾아 만듭니다.
 * get_player_stats에는 주간 전적과 변동이 없기 때문입니다.
 */
export function rankingSummaries(
  userId: string,
  stats: PlayerStats | null,
  weekRows: PlayerRankingRow[],
): RankingSummaries {
  const week = weekRows.find((row) => row.userId === userId);
  return {
    MONTH: stats
      ? {
          rank: stats.monthRank,
          points: stats.monthPoints,
          change: stats.monthRankChange,
          wins: stats.monthWins,
          losses: stats.monthLosses,
          matches: stats.monthMatches,
        }
      : emptySummary,
    WEEK: week
      ? {
          rank: week.pointsRank,
          points: week.points,
          change: week.rankChange,
          wins: week.wins,
          losses: week.losses,
          matches: week.matches,
        }
      : emptySummary,
  };
}
