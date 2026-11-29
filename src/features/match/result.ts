import type {
  DisputeReason,
  MatchResultDetail,
  NotPlayedReason,
  PointPreview,
} from "@/apis/matchResults.types";
import type {
  PlayerRankingRow,
  PointOutcome,
  RankingChange,
} from "@/apis/rankings.types";

import { formatDeadline } from "@/features/player/format";
import {
  rankingChangePath,
  resultConfirmPath,
  resultCorrectionPath,
  resultInputPath,
} from "./paths";

// 경기 결과 화면(결과 입력, 결과 확인, 이의 제기, 결과 수정 요청 받음, 랭킹 변화)의 계산과 문구입니다.

/** 세트는 1~5개, 게임 수는 0~20 (DB의 winner_from_games와 같은 규칙) */
export const MAX_SETS = 5;
export const MAX_GAMES = 20;
/** 이의 제기 자세한 내용 글자 수 */
export const DETAIL_MAX_LENGTH = 200;
/** 경기가 끝나고 결과를 입력할 수 있는 기간 */
const INPUT_DAYS = 3;
/** 랭킹 매치 승리 기본 포인트. 랭킹 변화 화면의 "한 번 더 이기면" 계산에 씁니다. */
const WIN_POINTS = 3;

/** 한 세트의 게임 수. left는 화면 왼쪽 사람(결과 입력은 나, 이의 제기는 입력한 사람)입니다. */
export type SetScore = { left: number; right: number };

export function emptySet(): SetScore {
  return { left: 0, right: 0 };
}

export function toSets(left: number[], right: number[]): SetScore[] {
  return left.map((games, index) => ({
    left: games,
    right: right[index] ?? 0,
  }));
}

export function gamesOf(sets: SetScore[], side: keyof SetScore) {
  return sets.map((set) => set[side]);
}

export function sameSets(a: SetScore[], b: SetScore[]) {
  return (
    a.length === b.length &&
    a.every(
      (set, index) =>
        set.left === b[index].left && set.right === b[index].right,
    )
  );
}

export type SetCheck = {
  /** 세트를 더 많이 이긴 쪽. 기권·중단 경기에서 같으면 null */
  winner: "LEFT" | "RIGHT" | null;
  /** 보낼 수 없는 이유. 보낼 수 있으면 null */
  problem: string | null;
};

/** 세트 스코어 검사. 기권·중단 경기가 아니면 세트마다 승자가 있어야 하고 이긴 세트 수가 달라야 합니다. */
export function checkSets(sets: SetScore[], isRetired: boolean): SetCheck {
  if (sets.length < 1 || sets.length > MAX_SETS) {
    return { winner: null, problem: "세트 스코어를 1~5세트로 입력해 주세요" };
  }
  let leftSets = 0;
  let rightSets = 0;
  for (const [index, set] of sets.entries()) {
    if (set.left > set.right) leftSets += 1;
    else if (set.right > set.left) rightSets += 1;
    else if (!isRetired) {
      return {
        winner: null,
        problem: `${index + 1}세트의 승자가 정해지지 않았어요`,
      };
    }
  }
  if (leftSets > rightSets) return { winner: "LEFT", problem: null };
  if (rightSets > leftSets) return { winner: "RIGHT", problem: null };
  if (isRetired) return { winner: null, problem: null };
  return {
    winner: null,
    problem: "이긴 세트 수가 같아요. 스코어를 확인해 주세요",
  };
}

/** 스코어판의 큰 숫자. 1세트면 게임 수, 여러 세트면 이긴 세트 수 */
export function headlineScore(left: number[], right: number[]) {
  if (left.length === 1) return [left[0], right[0]] as const;
  const leftSets = left.filter((games, index) => games > right[index]).length;
  const rightSets = left.filter((games, index) => games < right[index]).length;
  return [leftSets, rightSets] as const;
}

/** "1세트 6 : 4" 또는 "1세트 6 : 4, 2세트 3 : 6" */
export function setSummary(left: number[], right: number[]) {
  return left
    .map((games, index) => `${index + 1}세트 ${games} : ${right[index]}`)
    .join(", ");
}

/** "6 : 4" 또는 "6:4, 3:6, 6:2" (왼쪽 사람 기준) */
export function scoreText(left: number[], right: number[]) {
  if (left.length === 1) return `${left[0]} : ${right[0]}`;
  return left.map((games, index) => `${games}:${right[index]}`).join(", ");
}

/** 결과 입력 기한: 경기가 끝나고 3일 */
export function inputDeadline(endsAt: string) {
  return new Date(
    new Date(endsAt).getTime() + INPUT_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();
}

/** "47시간 남음", 한 시간이 안 남았으면 "30분 남음" */
export function remainingLabel(deadline: string, now = Date.now()) {
  const ms = new Date(deadline).getTime() - now;
  if (ms <= 0) return "기한 지남";
  const hours = Math.floor(ms / (60 * 60 * 1000));
  if (hours >= 1) return `${hours}시간 남음`;
  return `${Math.max(1, Math.floor(ms / (60 * 1000)))}분 남음`;
}

export const outcomeLabels: Record<PointOutcome, string> = {
  WIN: "승리",
  LOSS: "패배",
  RETIRE_WIN: "기권승",
  RETIRE_LOSS: "기권패",
  NO_SHOW: "노쇼",
  PARTICIPATION: "참여",
};

/** 기본 포인트의 이름. 지면 참가 포인트입니다. */
const basePointLabels: Record<PointOutcome, string> = {
  WIN: "승리",
  LOSS: "참가",
  RETIRE_WIN: "기권승",
  RETIRE_LOSS: "기권패",
  NO_SHOW: "노쇼",
  PARTICIPATION: "참여",
};

export function isWin(outcome: PointOutcome) {
  return outcome === "WIN" || outcome === "RETIRE_WIN";
}

const CAPPED_COPY = "같은 상대와는 한 달에 3경기까지 포인트를 받아요";

function bonusReason(basis: PointPreview["bonusBasis"]) {
  return basis === "NTRP"
    ? "나보다 NTRP가 높은 상대에게 이겨서"
    : "나보다 순위가 높은 상대에게 이겨서";
}

/** 결과 입력 화면: "확인되면 +4P 받아요. 승리 +3, 나보다 순위가 높은 상대에게 이겨서 +1" */
export function previewCopy(preview: PointPreview) {
  if (preview.capped) return `${CAPPED_COPY}. 이번 경기는 포인트가 없어요`;
  if (preview.points === 0) {
    return `확인돼도 포인트는 없어요. ${outcomeLabels[preview.outcome]}는 0P예요`;
  }
  const parts = [`${basePointLabels[preview.outcome]} +${preview.basePoints}`];
  if (preview.upsetBonus > 0) {
    parts.push(`${bonusReason(preview.bonusBasis)} +${preview.upsetBonus}`);
  }
  return `확인되면 +${preview.points}P 받아요. ${parts.join(", ")}`;
}

/** 결과 확인 화면 안내: "확인하면 지우님은 참가 포인트 +1P를 받아요. ..." */
export function confirmCopy(nickname: string, preview: PointPreview | null) {
  const tail =
    "스코어가 다르면 이의 제기를 눌러 주세요. 운영진이 확인 후 반영해요.";
  if (!preview) return `확인하면 결과가 확정되고 랭킹에 반영돼요. ${tail}`;
  if (preview.capped) {
    return `확인하면 결과가 확정돼요. ${CAPPED_COPY}. ${tail}`;
  }
  if (preview.points === 0) {
    return `확인하면 결과가 확정돼요. ${outcomeLabels[preview.outcome]}는 포인트가 없어요. ${tail}`;
  }
  return `확인하면 ${nickname}님은 ${basePointLabels[preview.outcome]} 포인트 +${preview.points}P를 받아요. ${tail}`;
}

export const disputeReasonOptions: { value: DisputeReason; label: string }[] = [
  { value: "SCORE_MISMATCH", label: "스코어가 달라요" },
  { value: "WINNER_REVERSED", label: "승패가 반대예요" },
  { value: "NOT_PLAYED", label: "경기를 하지 않았어요" },
  { value: "OTHER", label: "기타" },
];

export const notPlayedOptions: { value: NotPlayedReason; label: string }[] = [
  { value: "OPPONENT_NO_SHOW", label: "상대가 안 왔어요" },
  { value: "MATCH_CANCELED", label: "경기가 취소됐어요" },
];

/** 스코어가 달라요·승패가 반대예요는 입력한 사람에게 수정 요청이 갑니다. */
export function goesToSubmitter(reason: DisputeReason) {
  return reason === "SCORE_MISMATCH" || reason === "WINNER_REVERSED";
}

export function detailRequired(reason: DisputeReason) {
  return reason === "NOT_PLAYED" || reason === "OTHER";
}

export function disputeNotice(reason: DisputeReason, submitter: string) {
  if (goesToSubmitter(reason)) {
    return `이의를 제기하면 랭킹 반영이 멈추고 ${submitter}님에게 알림이 가요. 운영진이 확인한 뒤 결과를 반영해요.`;
  }
  if (reason === "NOT_PLAYED") {
    return "보내는 순간 랭킹 반영이 멈춰요. 운영진이 확인한 뒤 반영하고, 노쇼로 확인되면 결과는 지워지고 신뢰도에 반영돼요.";
  }
  return "보내는 순간 랭킹 반영이 멈춰요. 운영진이 확인한 뒤 반영해요.";
}

export function disputeToast(reason: DisputeReason) {
  // 토스트는 한 줄이라 짧게 씁니다.
  return goesToSubmitter(reason)
    ? "이의를 제기했어요. 상대 응답을 기다려요"
    : "이의를 제기했어요. 운영진이 확인해요";
}

/** 랭킹 변화 카드의 순위: "15→12위", 처음 순위에 오르면 "12위" */
export function rankChangeText(before: number | null, after: number | null) {
  if (after === null) return "-";
  return before === null ? `${after}위` : `${before}→${after}위`;
}

/** "나보다 순위가 높은 상대에게 승리 (지우 9위)" */
export function upsetBonusCopy(change: RankingChange) {
  const names = change.opponentNicknames.join("·");
  if (change.bonusBasis === "NTRP") {
    const ntrp =
      change.opponentNtrpAtMatch === null
        ? ""
        : ` NTRP ${change.opponentNtrpAtMatch.toFixed(1)}`;
    return `나보다 NTRP가 높은 상대에게 승리 (${names}${ntrp})`;
  }
  const rank =
    change.opponentRankAtMatch === null
      ? ""
      : ` ${Math.round(change.opponentRankAtMatch)}위`;
  return `나보다 순위가 높은 상대에게 승리 (${names}${rank})`;
}

export function basePointCopy(outcome: PointOutcome) {
  return outcome === "LOSS" ? "참가 (패배)" : outcomeLabels[outcome];
}

/** 그 경기가 있는 주가 지금 주인지 */
export function isCurrentPeriod(
  periodStart: string,
  periodEnd: string,
  now = Date.now(),
) {
  return (
    new Date(periodStart).getTime() <= now &&
    now < new Date(periodEnd).getTime()
  );
}

/**
 * 순위가 비슷한 플레이어: 바로 위와 바로 아래 순위 한 명씩(없으면 가까운 순).
 * nextRank는 한 번 더 이기면(+3P) 오를 수 있는 순위입니다. 오를 수 없으면 null입니다.
 */
export function similarRankPlayers(rows: PlayerRankingRow[], limit = 2) {
  const me = rows.find((row) => row.isMe);
  const others = rows.filter((row) => !row.isMe);
  if (!me) return { players: others.slice(0, limit), nextRank: null };

  const byDistance = [...others].sort(
    (a, b) =>
      Math.abs(a.pointsRank - me.pointsRank) -
        Math.abs(b.pointsRank - me.pointsRank) || a.pointsRank - b.pointsRank,
  );
  const above = byDistance.find((row) => row.pointsRank < me.pointsRank);
  const below = byDistance.find((row) => row.pointsRank > me.pointsRank);
  const picked = [above, below].filter(
    (row): row is PlayerRankingRow => row !== undefined,
  );
  for (const row of byDistance) {
    if (picked.length >= limit) break;
    if (!picked.includes(row)) picked.push(row);
  }
  const players = picked
    .slice(0, limit)
    .sort((a, b) => a.pointsRank - b.pointsRank);

  const ahead = others.filter(
    (row) => row.points > me.points + WIN_POINTS,
  ).length;
  const nextRank = ahead + 1 < me.pointsRank ? ahead + 1 : null;
  return { players, nextRank };
}

/** 보는 사람 기준 상대 팀 닉네임 */
export function opponentNamesOf(result: MatchResultDetail) {
  return (
    result.myTeam === "A" ? result.teamBNicknames : result.teamANicknames
  ).join("·");
}

/** 결과 화면에서 할 수 있는 일이 없을 때의 안내. 할 수 있으면 null입니다. */
export type ResultBlock = {
  title: string;
  description?: string;
  action?: { label: string; to: string };
};

/**
 * 결과 상태에 따라 결과 입력(INPUT)·결과 확인과 이의 제기(CONFIRM)·결과 수정 요청 받음(CORRECTION)
 * 화면을 계속할 수 있는지 봅니다. 결과가 아직 없으면 INPUT만 계속할 수 있습니다.
 */
export function resultBlock(
  result: MatchResultDetail | null,
  screen: "INPUT" | "CONFIRM" | "CORRECTION",
): ResultBlock | null {
  if (!result) return null;
  const matchId = result.matchId;
  const opponents = opponentNamesOf(result);
  const awaitingCorrection =
    result.status === "DISPUTED" &&
    result.dispute?.status === "AWAITING_SUBMITTER";

  if (result.myTeam === null) {
    return { title: "이 경기의 참가자만 결과를 볼 수 있어요" };
  }
  if (result.status === "CONFIRMED") {
    return {
      title: "결과가 확정됐어요",
      description: "랭킹에 반영됐어요.",
      action: { label: "랭킹 변화 보기", to: rankingChangePath(matchId) },
    };
  }
  if (result.status === "PENDING_CONFIRMATION") {
    if (result.myTeam === "B") {
      return screen === "CONFIRM"
        ? null
        : {
            title: `${opponents}님이 결과를 먼저 입력했어요`,
            description: "결과가 맞는지 확인해 주세요.",
            action: { label: "결과 확인", to: resultConfirmPath(matchId) },
          };
    }
    return {
      title: "결과를 보냈어요",
      description: `${opponents}님이 확인하면 랭킹에 반영돼요. ${formatDeadline(result.confirmBy)}까지 응답이 없으면 자동으로 확인돼요.`,
    };
  }
  if (awaitingCorrection) {
    if (result.myTeam === "A") {
      return screen === "CORRECTION"
        ? null
        : {
            title: `${opponents}님이 결과 수정을 요청했어요`,
            action: {
              label: "수정 요청 보기",
              to: resultCorrectionPath(matchId),
            },
          };
    }
    return {
      title: "결과 수정을 요청했어요",
      description: `${opponents}님이 48시간 안에 응답해요. 동의하지 않으면 운영진이 확인해요.`,
    };
  }
  if (result.status === "VOIDED") {
    return { title: "운영진이 이 경기 결과를 지웠어요" };
  }
  return {
    title: "운영진이 결과를 확인하고 있어요",
    description: "확인이 끝나면 랭킹에 반영돼요.",
  };
}

/** 결과 확인·수정 요청 화면인데 아직 결과가 없을 때 */
export function noResultBlock(matchId: string): ResultBlock {
  return {
    title: "아직 입력된 결과가 없어요",
    action: { label: "결과 입력", to: resultInputPath(matchId) },
  };
}

/** 팀 이름. 내가 있으면 "(나)"를 붙입니다. 예: "지우 (나)", "태윤·서아" */
export function teamName(ids: string[], nicknames: string[], myId?: string) {
  return nicknames
    .map((nickname, index) =>
      ids[index] === myId ? `${nickname} (나)` : nickname,
    )
    .join("·");
}
