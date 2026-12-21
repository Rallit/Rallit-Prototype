// 경기 결과 타입입니다. DB와의 변환은 matchResults.ts에서 합니다.
// 결과는 게임 목록으로 기록합니다(MatchGames). 참가자 누구나 경기 후 72시간 동안 게임을 더하고 고치며,
// 72시간이 지나면 자동으로 확정됩니다.
// 아래쪽의 ResultStatus, MatchResultDetail 등은 이전 방식(한 사람이 입력하고 상대가 확인)의 타입입니다.
// 이전 방식으로 기록된 경기와 features/match/result.ts가 아직 씁니다.
import type { MatchFormat, MatchType } from "./matches.types";
import type { PointOutcome } from "./rankings.types";

/** 경기 결과에 따른 포인트 기록: 승리, 무승부, 패배, 참가, 기권패, 노쇼 (이전 방식의 기권승 포함) */
export type GameOutcome = PointOutcome | "DRAW";

/** 경기에 참가 확정된 플레이어 */
export type GamePlayer = {
  userId: string;
  nickname: string;
};

/** 결과 기록 화면의 게임 한 개 */
export type MatchGame = {
  /** 이전 방식으로 기록된 경기의 게임(세트)은 id가 없고 고칠 수 없습니다. */
  id: string | null;
  winners: GamePlayer[];
  losers: GamePlayer[];
  /** 스코어는 선택 입력입니다. */
  winnerScore: number | null;
  loserScore: number | null;
  /** 마지막으로 고친 사람. 탈퇴했으면 null */
  updatedByNickname: string | null;
  /** 고칠 때 다른 참가자가 먼저 고쳤는지 확인하는 값입니다. DB 값을 그대로 돌려줍니다. */
  updatedAt: string;
};

/** 결과 기록 화면(MCH-05-01)의 경기와 게임 목록 */
export type MatchGames = {
  matchId: string;
  matchType: MatchType;
  format: MatchFormat;
  /** 열림, 취소됨 */
  status: "OPEN" | "CANCELED";
  startsAt: string;
  endsAt: string;
  courtName: string;
  /** 자동 확정 시각 (경기가 끝나고 72시간 뒤) */
  deadline: string;
  confirmedAt: string | null;
  /** 이전 방식(입력 후 상대 확인)으로 기록된 경기. 보기만 합니다. */
  legacy: boolean;
  /** 보는 사람이 참가 확정된 플레이어인지. 아니면 확정된 결과만 받습니다. */
  isParticipant: boolean;
  /** 기권하거나 오지 않은 플레이어 (랭킹 매치만) */
  forfeitIds: string[];
  /** 참가 확정된 플레이어. 연 사람이 먼저입니다. */
  players: GamePlayer[];
  /** 기록한 순서입니다. */
  games: MatchGame[];
  /** 확정 뒤 내가 받은 랭킹 포인트. 없으면 null */
  myPoints: { outcome: GameOutcome; points: number } | null;
  /** 게임이나 기권·노쇼가 바뀔 때마다 오르는 값. 추가와 기권·노쇼 저장 때 그대로 돌려줍니다. */
  version: number;
};

/** 게임 추가·수정 입력 */
export type GameInput = {
  winnerIds: string[];
  loserIds: string[];
  winnerScore: number | null;
  loserScore: number | null;
};

// 여기부터 이전 방식(한 사람이 입력하고 상대가 확인)의 타입입니다.

/** 확인 대기, 확정, 수정 요청 중, 운영진 확인, 무효 */
export type ResultStatus =
  "PENDING_CONFIRMATION" | "CONFIRMED" | "DISPUTED" | "ADMIN_REVIEW" | "VOIDED";

/** 스코어가 달라요, 승패가 반대예요, 경기를 하지 않았어요, 기타 */
export type DisputeReason =
  "SCORE_MISMATCH" | "WINNER_REVERSED" | "NOT_PLAYED" | "OTHER";

/** 상대가 안 왔어요, 경기가 취소됐어요 */
export type NotPlayedReason = "OPPONENT_NO_SHOW" | "MATCH_CANCELED";

/** 입력한 사람의 응답 대기, 동의해서 반영됨, 운영진 확인, 운영진 처리 끝 */
export type DisputeStatus =
  "AWAITING_SUBMITTER" | "ACCEPTED" | "ADMIN_REVIEW" | "RESOLVED";

export type ResultTeam = "A" | "B";

/**
 * 결과 기록(INPUT): 아직 아무도 게임을 기록하지 않은 경기.
 * 결과 확인(CONFIRM): 다른 참가자가 게임이나 기권·노쇼를 기록·수정한 뒤 내가 결과 화면을 보지 않은 경기.
 * 결과 수정 요청 응답(CORRECTION)은 이전 방식의 값으로, 지금은 돌아오지 않습니다.
 */
export type ResultTaskKind = "INPUT" | "CONFIRM" | "CORRECTION";

/**
 * 매치 현황 상단 '결과 입력 필요'·'결과 확인 요청' 카드 한 장입니다.
 * 경기가 끝나고 72시간 안이고 아직 확정되지 않은 경기입니다(ResultTaskKind 참고).
 */
export type ResultTask = {
  task: ResultTaskKind;
  matchId: string;
  resultId: string | null;
  disputeId: string | null;
  /** 자동 확정 시각 (경기가 끝나고 72시간 뒤) */
  deadline: string;
  matchType: MatchType;
  format: MatchFormat;
  startsAt: string;
  endsAt: string;
  courtName: string;
  courtDistrict: string;
  feePerPerson: number;
  ntrpMin: number | null;
  ntrpMax: number | null;
  opponentNicknames: string[];
};

export type ResultDispute = {
  id: string;
  reason: DisputeReason;
  notPlayedReason: NotPlayedReason | null;
  detail: string | null;
  /** 고친 스코어(A팀 = 입력한 사람의 팀) */
  teamAGames: number[] | null;
  teamBGames: number[] | null;
  winnerTeam: ResultTeam | null;
  status: DisputeStatus;
  respondBy: string | null;
  raisedBy: string;
  createdAt: string;
};

/** 결과 확인·이의 제기·결과 수정 요청 화면의 결과입니다. */
export type MatchResultDetail = {
  resultId: string;
  matchId: string;
  submittedBy: string;
  teamA: string[];
  teamANicknames: string[];
  teamB: string[];
  teamBNicknames: string[];
  teamAGames: number[];
  teamBGames: number[];
  winnerTeam: ResultTeam;
  isRetired: boolean;
  status: ResultStatus;
  submittedAt: string;
  /** 확인 기한 (입력 후 48시간). 지나면 자동 확인됩니다. */
  confirmBy: string;
  confirmedAt: string | null;
  autoConfirmed: boolean;
  /** 보는 사람의 팀. 경기 참가자가 아니면 null */
  myTeam: ResultTeam | null;
  dispute: ResultDispute | null;
};

/** "확인되면 +4P 받아요" 미리보기 */
export type PointPreview = {
  outcome: PointOutcome;
  basePoints: number;
  upsetBonus: number;
  points: number;
  /** 같은 상대와 이번 시즌 3경기를 넘어 포인트가 없는 경우 */
  capped: boolean;
  /** 이변 보너스 기준: 순위 또는 NTRP */
  bonusBasis: "RANK" | "NTRP" | null;
  myRank: number | null;
  opponentRank: number | null;
  myNtrp: number | null;
  opponentNtrp: number | null;
};
