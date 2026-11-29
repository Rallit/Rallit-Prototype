import { supabase } from "@/lib/supabase";
import {
  mockMatchResult,
  mockPointPreview,
  mockResultTasks,
} from "@/mocks/matchResults";
import type { MatchFormat, MatchType } from "./matches.types";
import type {
  DisputeInput,
  DisputeReason,
  DisputeStatus,
  MatchResultDetail,
  NotPlayedReason,
  PointPreview,
  ResultStatus,
  ResultTask,
  ResultTaskKind,
  ResultTeam,
  SubmitResultInput,
} from "./matchResults.types";
import type { PointOutcome } from "./rankings.types";

// 화면은 이 파일의 함수만 부릅니다.
// 확인 기한(48시간)이 지난 결과는 DB 함수가 읽을 때 자동 확인하고 포인트를 반영합니다(지연 처리).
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

/** get_match_result 함수가 돌려주는 한 행입니다. */
type MatchResultRow = {
  result_id: string;
  match_id: string;
  submitted_by: string;
  team_a: string[];
  team_a_nicknames: string[];
  team_b: string[];
  team_b_nicknames: string[];
  team_a_games: number[];
  team_b_games: number[];
  winner_team: ResultTeam;
  is_retired: boolean;
  status: ResultStatus;
  submitted_at: string;
  confirm_by: string;
  confirmed_at: string | null;
  auto_confirmed: boolean;
  my_team: ResultTeam | null;
  dispute_id: string | null;
  dispute_reason: DisputeReason | null;
  dispute_not_played_reason: NotPlayedReason | null;
  dispute_detail: string | null;
  dispute_team_a_games: number[] | null;
  dispute_team_b_games: number[] | null;
  dispute_winner_team: ResultTeam | null;
  dispute_status: DisputeStatus | null;
  dispute_respond_by: string | null;
  dispute_raised_by: string | null;
  dispute_created_at: string | null;
};

type PointPreviewRow = {
  outcome: PointOutcome;
  base_points: number;
  upset_bonus: number;
  points: number;
  capped: boolean;
  bonus_basis: "RANK" | "NTRP" | null;
  my_rank: number | null;
  opponent_rank: number | null;
  my_ntrp: number | null;
  opponent_ntrp: number | null;
};

function toMatchResult(row: MatchResultRow): MatchResultDetail {
  return {
    resultId: row.result_id,
    matchId: row.match_id,
    submittedBy: row.submitted_by,
    teamA: row.team_a,
    teamANicknames: row.team_a_nicknames,
    teamB: row.team_b,
    teamBNicknames: row.team_b_nicknames,
    teamAGames: row.team_a_games,
    teamBGames: row.team_b_games,
    winnerTeam: row.winner_team,
    isRetired: row.is_retired,
    status: row.status,
    submittedAt: row.submitted_at,
    confirmBy: row.confirm_by,
    confirmedAt: row.confirmed_at,
    autoConfirmed: row.auto_confirmed,
    myTeam: row.my_team,
    dispute:
      row.dispute_id &&
      row.dispute_reason &&
      row.dispute_status &&
      row.dispute_raised_by &&
      row.dispute_created_at
        ? {
            id: row.dispute_id,
            reason: row.dispute_reason,
            notPlayedReason: row.dispute_not_played_reason,
            detail: row.dispute_detail,
            teamAGames: row.dispute_team_a_games,
            teamBGames: row.dispute_team_b_games,
            winnerTeam: row.dispute_winner_team,
            status: row.dispute_status,
            respondBy: row.dispute_respond_by,
            raisedBy: row.dispute_raised_by,
            createdAt: row.dispute_created_at,
          }
        : null,
  };
}

/** 내가 할 결과 일(결과 입력, 결과 확인, 결과 수정 요청 응답). 기한이 이른 순입니다. */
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
 * 경기 결과와 이의 내용. 결과가 아직 없으면 null입니다.
 * 경기 참가자는 모든 상태를, 다른 사용자는 확정된 결과만 받습니다.
 */
export async function getMatchResult(
  matchId: string,
): Promise<MatchResultDetail | null> {
  if (!supabase) return mockMatchResult(matchId);

  const { data, error } = await supabase
    .rpc("get_match_result", { p_match_id: matchId })
    .maybeSingle<MatchResultRow>();
  if (error) throw error;
  return data ? toMatchResult(data) : null;
}

/**
 * 결과 입력 (랭킹 매치, 경기 후 3일 안). 상대 팀에게 확인 요청이 갑니다.
 * 다른 참가자가 먼저 입력했으면 RPC_ERROR.RESULT_ALREADY_SUBMITTED(RL008)를 던집니다.
 */
export async function submitMatchResult(
  input: SubmitResultInput,
): Promise<void> {
  if (!supabase) return;

  const { error } = await supabase.rpc("submit_match_result", {
    p_match_id: input.matchId,
    p_team_a_games: input.myTeamGames,
    p_team_b_games: input.opponentGames,
    p_is_retired: input.isRetired ?? false,
    p_retired_my_team_won: input.retiredMyTeamWon ?? null,
    p_partner_id: input.partnerId ?? null,
  });
  if (error) throw error;
}

/** 결과 확인. 확정되고 랭킹에 반영됩니다. */
export async function confirmMatchResult(resultId: string): Promise<void> {
  if (!supabase) return;

  const { error } = await supabase.rpc("confirm_match_result", {
    p_result_id: resultId,
  });
  if (error) throw error;
}

/**
 * 이의 제기. 랭킹 반영이 멈춥니다.
 * 스코어가 달라요·승패가 반대예요는 입력한 사람에게 수정 요청이 가고,
 * 경기를 하지 않았어요·기타는 바로 운영진 확인으로 넘어갑니다.
 */
export async function disputeMatchResult(input: DisputeInput): Promise<void> {
  if (!supabase) return;

  const { error } = await supabase.rpc("dispute_match_result", {
    p_result_id: input.resultId,
    p_reason: input.reason,
    p_not_played_reason: input.notPlayedReason ?? null,
    p_detail: input.detail ?? null,
    p_team_a_games: input.submitterTeamGames ?? null,
    p_team_b_games: input.myTeamGames ?? null,
  });
  if (error) throw error;
}

/** 결과 수정 요청에 응답. 동의하면 바로 반영되고, 동의하지 않으면 운영진 확인으로 넘어갑니다. */
export async function respondToCorrection(
  disputeId: string,
  agree: boolean,
): Promise<void> {
  if (!supabase) return;

  const { error } = await supabase.rpc("respond_to_result_correction", {
    p_dispute_id: disputeId,
    p_agree: agree,
  });
  if (error) throw error;
}

/** "확인되면 +4P 받아요" 미리보기. 저장하지 않습니다. 복식은 partnerId가 필요합니다. */
export async function previewResultPoints(input: {
  matchId: string;
  myTeamWon: boolean;
  isRetired?: boolean;
  partnerId?: string;
}): Promise<PointPreview> {
  if (!supabase) return mockPointPreview(input.myTeamWon);

  const { data, error } = await supabase
    .rpc("preview_result_points", {
      p_match_id: input.matchId,
      p_my_team_won: input.myTeamWon,
      p_is_retired: input.isRetired ?? false,
      p_partner_id: input.partnerId ?? null,
    })
    .single<PointPreviewRow>();
  if (error) throw error;
  return {
    outcome: data.outcome,
    basePoints: data.base_points,
    upsetBonus: data.upset_bonus,
    points: data.points,
    capped: data.capped,
    bonusBasis: data.bonus_basis,
    myRank: data.my_rank,
    opponentRank: data.opponent_rank,
    myNtrp: data.my_ntrp,
    opponentNtrp: data.opponent_ntrp,
  };
}
