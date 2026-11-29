import { rankPlayers } from "@/features/ranking/score";
import { supabase } from "@/lib/supabase";
import {
  mockPlayerRanking,
  mockRankingChange,
  playerRecordsMock,
} from "@/mocks/rankings";
import type {
  PlayerRankingPeriod,
  PlayerRankingRow,
  PointOutcome,
  RankingChange,
  RankingEntry,
  RankingPeriod,
} from "./rankings.types";

// 화면은 이 파일의 함수만 부릅니다.
// listRankings는 목 데이터 랭킹 화면(/ranking)용이라 Supabase 연결 여부와 상관없이 목 데이터를 돌려줍니다.
// 플레이어 탭 랭킹은 아래 getPlayerRanking이 DB의 랭킹 포인트로 계산합니다.

export async function listRankings(
  period: RankingPeriod,
): Promise<RankingEntry[]> {
  return rankPlayers(playerRecordsMock(period));
}

// ---------------------------------------------------------------------------
// 플레이어 탭 랭킹: DB의 랭킹 포인트로 순위를 계산합니다(get_ranking, get_ranking_change).
// 확인 기한이 지난 결과는 읽을 때 자동 확인되어 순위에 반영됩니다(지연 처리).
// ---------------------------------------------------------------------------

/** get_ranking 함수가 돌려주는 한 행입니다. */
type PlayerRankingDbRow = {
  user_id: string;
  nickname: string;
  ntrp: string | null;
  tennis_started_on: string | null;
  points: number;
  wins: number;
  losses: number;
  matches: number;
  points_rank: number;
  participation_rank: number;
  rank_change: number | null;
  is_me: boolean;
  period_start: string;
  period_end: string;
};

/** get_ranking_change 함수가 돌려주는 한 행입니다. */
type RankingChangeDbRow = {
  match_id: string;
  outcome: PointOutcome;
  base_points: number;
  upset_bonus: number;
  points: number;
  capped: boolean;
  bonus_basis: "RANK" | "NTRP" | null;
  opponent_rank_at_match: number | null;
  opponent_ntrp_at_match: number | null;
  opponent_nicknames: string[] | null;
  my_games: number[] | null;
  opponent_games: number[] | null;
  period_start: string;
  period_end: string;
  points_before: number;
  points_after: number;
  rank_before: number | null;
  rank_after: number | null;
  matches_in_period: number;
};

/**
 * 플레이어 랭킹 순위표. 포인트순으로 옵니다(참여순은 participationRank로 정렬).
 * offset 0은 이번 기간, -1은 지난 기간(지난주 결과, 지난달 순위)입니다.
 * 기간 안에 경기가 없는 사람은 나오지 않으므로, 새 주가 막 시작했으면 빈 목록입니다.
 */
export async function getPlayerRanking(
  period: PlayerRankingPeriod,
  offset = 0,
): Promise<PlayerRankingRow[]> {
  if (!supabase) return mockPlayerRanking(period, offset);

  const { data, error } = await supabase.rpc("get_ranking", {
    p_period: period,
    p_offset: offset,
  });
  if (error) throw error;
  return (data as PlayerRankingDbRow[]).map((row) => ({
    userId: row.user_id,
    nickname: row.nickname,
    ntrp: row.ntrp,
    tennisStartedOn: row.tennis_started_on
      ? row.tennis_started_on.slice(0, 7)
      : null,
    points: row.points,
    wins: row.wins,
    losses: row.losses,
    matches: row.matches,
    pointsRank: row.points_rank,
    participationRank: row.participation_rank,
    rankChange: row.rank_change,
    isMe: row.is_me,
    periodStart: row.period_start,
    periodEnd: row.period_end,
  }));
}

/** 랭킹 변화 화면: 한 경기로 받은 포인트와 그 주의 반영 전후 순위 */
export async function getRankingChange(
  matchId: string,
): Promise<RankingChange> {
  if (!supabase) return mockRankingChange(matchId);

  const { data, error } = await supabase
    .rpc("get_ranking_change", { p_match_id: matchId })
    .single<RankingChangeDbRow>();
  if (error) throw error;
  return {
    matchId: data.match_id,
    outcome: data.outcome,
    basePoints: data.base_points,
    upsetBonus: data.upset_bonus,
    points: data.points,
    capped: data.capped,
    bonusBasis: data.bonus_basis,
    opponentRankAtMatch: data.opponent_rank_at_match,
    opponentNtrpAtMatch: data.opponent_ntrp_at_match,
    opponentNicknames: data.opponent_nicknames ?? [],
    myGames: data.my_games,
    opponentGames: data.opponent_games,
    periodStart: data.period_start,
    periodEnd: data.period_end,
    pointsBefore: data.points_before,
    pointsAfter: data.points_after,
    rankBefore: data.rank_before,
    rankAfter: data.rank_after,
    matchesInPeriod: data.matches_in_period,
  };
}
