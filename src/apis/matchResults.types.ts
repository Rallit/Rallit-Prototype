// 경기 결과, 이의 제기, 결과 수정 요청 타입입니다. DB와의 변환은 matchResults.ts에서 합니다.
// A팀은 결과를 입력한 사람의 팀, B팀은 상대 팀입니다.
import type { MatchFormat, MatchType } from "./matches.types";
import type { PointOutcome } from "./rankings.types";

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

/** 결과 입력(INPUT), 결과 확인(CONFIRM), 결과 수정 요청 응답(CORRECTION) */
export type ResultTaskKind = "INPUT" | "CONFIRM" | "CORRECTION";

/** 매치 현황 상단 '결과 입력 필요' 카드 한 장입니다. */
export type ResultTask = {
  task: ResultTaskKind;
  matchId: string;
  resultId: string | null;
  disputeId: string | null;
  /** 입력은 경기 후 3일, 확인은 입력 후 48시간, 수정 요청 응답은 요청 후 48시간 */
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

export type SubmitResultInput = {
  matchId: string;
  /** 세트별 게임 수 (1~5세트) */
  myTeamGames: number[];
  opponentGames: number[];
  /** 기권하거나 중단된 경기 */
  isRetired?: boolean;
  /** 기권·중단 경기에서 내 팀이 이겼는지 */
  retiredMyTeamWon?: boolean;
  /** 복식에서 같은 팀이었던 플레이어 */
  partnerId?: string;
};

export type DisputeInput = {
  resultId: string;
  reason: DisputeReason;
  notPlayedReason?: NotPlayedReason;
  /** 경기를 하지 않았어요·기타는 필수 (200자까지) */
  detail?: string;
  /** 스코어가 달라요: 실제 스코어. 승패가 반대예요는 비우면 두 팀 스코어를 서로 바꿉니다. */
  submitterTeamGames?: number[];
  myTeamGames?: number[];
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
