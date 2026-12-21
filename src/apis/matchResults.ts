import { supabase } from "@/lib/supabase";
import {
  mockAddGame,
  mockDeleteGame,
  mockMatchGames,
  mockResultTasks,
  mockSetForfeits,
  mockUpdateGame,
} from "@/mocks/matchResults";
import type { MatchFormat, MatchType } from "./matches.types";
import type {
  GameInput,
  GameOutcome,
  GamePlayer,
  MatchGame,
  MatchGames,
  ResultTask,
  ResultTaskKind,
} from "./matchResults.types";

// 화면은 이 파일의 함수만 부릅니다.
// 결과는 게임 목록입니다. 참가자 누구나 경기 후 72시간 동안 게임을 더하고 고칠 수 있고,
// 72시간이 지나면 DB가 자동으로 확정해 랭킹 포인트를 반영합니다(10분마다, 그리고 읽을 때).
// Supabase가 연결되지 않았으면 최소 목 데이터로 동작합니다.

/** list_my_result_tasks 함수가 돌려주는 한 행입니다. */
type ResultTaskRow = {
  task: ResultTaskKind;
  match_id: string;
  result_id: string | null;
  dispute_id: string | null;
  deadline: string;
  match_type: MatchType;
  format: MatchFormat;
  starts_at: string;
  ends_at: string;
  court_name: string;
  court_district: string;
  fee_per_person: number;
  ntrp_min: number | null;
  ntrp_max: number | null;
  opponent_nicknames: string[] | null;
};

type MatchGameRow = {
  id: string | null;
  winner_ids: string[];
  loser_ids: string[];
  winner_nicknames: (string | null)[];
  loser_nicknames: (string | null)[];
  winner_score: number | null;
  loser_score: number | null;
  updated_by: string | null;
  updated_by_nickname: string | null;
  updated_at: string;
  created_at: string;
};

/** get_match_games 함수가 돌려주는 JSON입니다. */
type MatchGamesRow = {
  match_id: string;
  match_type: MatchType;
  format: MatchFormat;
  status: "OPEN" | "CANCELED";
  starts_at: string;
  ends_at: string;
  court_name: string | null;
  deadline: string;
  confirmed_at: string | null;
  legacy: boolean;
  is_participant: boolean;
  forfeit_ids: string[];
  players: { user_id: string; nickname: string }[];
  games: MatchGameRow[];
  my_points: { outcome: GameOutcome; points: number } | null;
  version: number;
};

function toPlayers(ids: string[], nicknames: (string | null)[]): GamePlayer[] {
  return ids.map((userId, index) => ({
    userId,
    nickname: nicknames[index] ?? "알 수 없는 플레이어",
  }));
}

function toMatchGame(row: MatchGameRow): MatchGame {
  return {
    id: row.id,
    winners: toPlayers(row.winner_ids, row.winner_nicknames),
    losers: toPlayers(row.loser_ids, row.loser_nicknames),
    winnerScore: row.winner_score,
    loserScore: row.loser_score,
    updatedByNickname: row.updated_by_nickname,
    updatedAt: row.updated_at,
  };
}

function toMatchGames(row: MatchGamesRow): MatchGames {
  return {
    matchId: row.match_id,
    matchType: row.match_type,
    format: row.format,
    status: row.status,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    courtName: row.court_name ?? "",
    deadline: row.deadline,
    confirmedAt: row.confirmed_at,
    legacy: row.legacy,
    isParticipant: row.is_participant,
    forfeitIds: row.forfeit_ids,
    players: row.players.map((player) => ({
      userId: player.user_id,
      nickname: player.nickname,
    })),
    games: row.games.map(toMatchGame),
    myPoints: row.my_points,
    version: row.version,
  };
}

function notFound() {
  return { code: "RL004", message: "매치를 찾지 못했어요." };
}

/**
 * 결과를 기록하거나 확인할 경기(경기가 끝나고 72시간 안, 확정 전). 기한이 이른 순입니다.
 * 홈 배너와 매치 현황이 씁니다. deadline은 자동 확정 시각입니다.
 * - INPUT: 아직 아무도 게임을 기록하지 않음
 * - CONFIRM: 다른 참가자가 기록·수정했고 내가 결과 화면(getMatchGames)을 아직 보지 않음
 */
export async function listMyResultTasks(): Promise<ResultTask[]> {
  if (!supabase) return mockResultTasks();

  const { data, error } = await supabase.rpc("list_my_result_tasks");
  if (error) throw error;
  return (data as ResultTaskRow[]).map((row) => ({
    task: row.task,
    matchId: row.match_id,
    resultId: row.result_id,
    disputeId: row.dispute_id,
    deadline: row.deadline,
    matchType: row.match_type,
    format: row.format,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    courtName: row.court_name,
    courtDistrict: row.court_district,
    feePerPerson: row.fee_per_person,
    ntrpMin: row.ntrp_min,
    ntrpMax: row.ntrp_max,
    opponentNicknames: row.opponent_nicknames ?? [],
  }));
}

/**
 * 결과 기록 화면의 경기와 게임 목록.
 * 경기 참가자는 언제나, 다른 사용자는 확정된 결과만 볼 수 있습니다(아니면 RL005).
 * 확정 시각이 지났으면 읽을 때 확정하고 포인트를 반영합니다.
 * 참가자가 읽으면 본 시각을 남겨 결과 확인 할 일(CONFIRM)이 사라집니다.
 */
export async function getMatchGames(matchId: string): Promise<MatchGames> {
  if (!supabase) {
    const data = mockMatchGames(matchId);
    if (!data) throw notFound();
    return data;
  }

  const { data, error } = await supabase.rpc("get_match_games", {
    p_match_id: matchId,
  });
  if (error) throw error;
  return toMatchGames(data as MatchGamesRow);
}

/**
 * 결과 요약용 조회(지난 매치 상세). getMatchGames와 같은 값을 돌려주지만 결과 화면을 본 것으로 남기지 않아,
 * 매치 현황의 결과 확인 할 일(CONFIRM)이 그대로 남습니다.
 */
export async function peekMatchGames(matchId: string): Promise<MatchGames> {
  if (!supabase) {
    const data = mockMatchGames(matchId);
    if (!data) throw notFound();
    return data;
  }

  const { data, error } = await supabase.rpc("peek_match_games", {
    p_match_id: matchId,
  });
  if (error) throw error;
  return toMatchGames(data as MatchGamesRow);
}

/**
 * 게임 추가. 새 게임 id를 돌려줍니다. expectedVersion은 화면에 보여 준 경기의 version입니다.
 * 그사이 다른 참가자가 게임이나 기권·노쇼를 바꿨으면 RL004, 확정됐으면 RL003,
 * 입력값이 맞지 않으면 RL006을 던집니다.
 */
export async function addMatchGame(
  matchId: string,
  expectedVersion: number,
  input: GameInput,
): Promise<string> {
  if (!supabase) return mockAddGame(matchId, expectedVersion, input);

  const { data, error } = await supabase.rpc("add_match_game", {
    p_match_id: matchId,
    p_expected_version: expectedVersion,
    p_winner_ids: input.winnerIds,
    p_loser_ids: input.loserIds,
    p_winner_score: input.winnerScore,
    p_loser_score: input.loserScore,
  });
  if (error) throw error;
  return data as string;
}

/**
 * 게임 수정. expectedUpdatedAt은 화면에 보여 준 게임의 updatedAt입니다.
 * 그사이 다른 참가자가 고치거나 지웠으면 RL004를 던집니다. 새 updatedAt을 돌려줍니다.
 */
export async function updateMatchGame(
  gameId: string,
  expectedUpdatedAt: string,
  input: GameInput,
): Promise<string> {
  if (!supabase) return mockUpdateGame(gameId, expectedUpdatedAt, input);

  const { data, error } = await supabase.rpc("update_match_game", {
    p_game_id: gameId,
    p_expected_updated_at: expectedUpdatedAt,
    p_winner_ids: input.winnerIds,
    p_loser_ids: input.loserIds,
    p_winner_score: input.winnerScore,
    p_loser_score: input.loserScore,
  });
  if (error) throw error;
  return data as string;
}

/** 게임 삭제. 수정과 같은 방식으로 다른 참가자가 먼저 고쳤는지 확인합니다. */
export async function deleteMatchGame(
  gameId: string,
  expectedUpdatedAt: string,
): Promise<void> {
  if (!supabase) {
    mockDeleteGame(gameId, expectedUpdatedAt);
    return;
  }

  const { error } = await supabase.rpc("delete_match_game", {
    p_game_id: gameId,
    p_expected_updated_at: expectedUpdatedAt,
  });
  if (error) throw error;
}

/**
 * 기권하거나 오지 않은 플레이어를 정합니다(랭킹 매치만). 빈 목록이면 모두 지웁니다.
 * 고른 플레이어는 확정될 때 랭킹 포인트 3점이 빠집니다.
 * 추가와 같은 방식으로 다른 참가자가 먼저 바꿨는지 확인합니다(RL004).
 */
export async function setMatchForfeits(
  matchId: string,
  expectedVersion: number,
  forfeitIds: string[],
): Promise<void> {
  if (!supabase) {
    mockSetForfeits(matchId, expectedVersion, forfeitIds);
    return;
  }

  const { error } = await supabase.rpc("set_match_forfeits", {
    p_match_id: matchId,
    p_expected_version: expectedVersion,
    p_forfeit_ids: forfeitIds,
  });
  if (error) throw error;
}
