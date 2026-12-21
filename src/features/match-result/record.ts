import type { MatchFormat } from "@/apis/matches.types";
import type {
  GameInput,
  GameOutcome,
  GamePlayer,
  MatchGame,
  MatchGames,
} from "@/apis/matchResults.types";

// 결과 기록 화면의 상태 판단과 계산입니다.
// 포인트 규칙(회의 2026-12-18)은 DB의 private.record_game_points와 같습니다:
// 플레이어마다 자기가 뛴 게임의 승패 수를 비교해 승리 4, 무승부 2, 패배 1,
// 게임에 나오지 않았으면 참가 1, 기권·노쇼 -3. 보너스는 없습니다.

/** 결과 기록 화면에서 지금 할 수 있는 일 */
export type RecordMode =
  /** 결과를 기록하지 않는 경기 (랠리 매치, 취소된 매치) */
  | { kind: "blocked"; title: string; description?: string }
  /** 경기가 아직 시작하지 않음 */
  | { kind: "before-start" }
  /** 게임을 더하고 고칠 수 있음 */
  | { kind: "editable" }
  /**
   * 보기만 함: 확정됨, 확정 시각이 지나 DB가 확정하는 중, 이전 방식으로 기록됨, 참가자가 아님.
   * 확정 여부는 DB의 confirmedAt으로만 정하고, 기기 시계는 확정 중인지 판단하는 데만 씁니다.
   */
  | {
      kind: "read-only";
      reason: "confirmed" | "confirming" | "legacy" | "viewer";
    };

export function recordMode(data: MatchGames, now: number): RecordMode {
  if (data.matchType === "RALLY") {
    return {
      kind: "blocked",
      title: "랠리 매치는 결과를 기록하지 않아요",
      description: "경기가 끝나면 참여 기록만 남아요.",
    };
  }
  if (data.status === "CANCELED") {
    return { kind: "blocked", title: "취소된 매치예요" };
  }
  if (data.legacy) return { kind: "read-only", reason: "legacy" };
  if (data.confirmedAt) return { kind: "read-only", reason: "confirmed" };
  if (new Date(data.deadline).getTime() <= now) {
    return { kind: "read-only", reason: "confirming" };
  }
  if (!data.isParticipant) return { kind: "read-only", reason: "viewer" };
  if (new Date(data.startsAt).getTime() > now) return { kind: "before-start" };
  return { kind: "editable" };
}

/** 단식은 한쪽에 한 명, 복식은 두 명까지 */
export function maxPlayersPerSide(format: MatchFormat) {
  return format === "SINGLES" ? 1 : 2;
}

export const pointsByOutcome: Record<GameOutcome, number> = {
  WIN: 4,
  RETIRE_WIN: 4,
  DRAW: 2,
  LOSS: 1,
  PARTICIPATION: 1,
  RETIRE_LOSS: -3,
  NO_SHOW: -3,
};

/** 플레이어별 보기 한 줄 */
export type PlayerRecord = GamePlayer & {
  wins: number;
  losses: number;
  forfeit: boolean;
  /** 지금 기록대로 확정되면 받을 결과. 아무 기록이 없으면 null */
  outcome: GameOutcome | null;
};

export function playerRecords(data: MatchGames): PlayerRecord[] {
  const hasResults = data.games.length > 0 || data.forfeitIds.length > 0;
  return data.players.map((player) => {
    const has = (side: GamePlayer[]) =>
      side.some((item) => item.userId === player.userId);
    const wins = data.games.filter((game) => has(game.winners)).length;
    const losses = data.games.filter((game) => has(game.losers)).length;
    const forfeit = data.forfeitIds.includes(player.userId);
    let outcome: GameOutcome | null = null;
    if (hasResults) {
      if (forfeit) outcome = wins + losses > 0 ? "RETIRE_LOSS" : "NO_SHOW";
      else if (wins > losses) outcome = "WIN";
      else if (wins < losses) outcome = "LOSS";
      else if (wins > 0) outcome = "DRAW";
      else outcome = "PARTICIPATION";
    }
    return { ...player, wins, losses, forfeit, outcome };
  });
}

/** 시트에서 입력 중인 게임. 스코어는 입력칸의 글자 그대로입니다. */
export type GameDraft = {
  winnerIds: string[];
  loserIds: string[];
  winnerScore: string;
  loserScore: string;
};

export function emptyDraft(): GameDraft {
  return { winnerIds: [], loserIds: [], winnerScore: "", loserScore: "" };
}

/** 고칠 게임의 입력값. 지금 참가자가 아닌 플레이어(참가 취소 등)는 빼서 다시 고르게 합니다. */
export function draftOf(game: MatchGame, players: GamePlayer[]): GameDraft {
  const current = (side: GamePlayer[]) =>
    side
      .map((player) => player.userId)
      .filter((id) => players.some((player) => player.userId === id));
  return {
    winnerIds: current(game.winners),
    loserIds: current(game.losers),
    winnerScore: game.winnerScore === null ? "" : String(game.winnerScore),
    loserScore: game.loserScore === null ? "" : String(game.loserScore),
  };
}

/** 숫자만 남기고 두 자리까지 */
export function cleanScore(text: string) {
  return text.replace(/\D/g, "").slice(0, 2);
}

function scoreOf(text: string) {
  return text === "" ? null : Number(text);
}

/** 저장할 수 없으면 그 이유, 저장할 수 있으면 null. 플레이어를 다 고르지 않았으면 문구 없이 막습니다. */
export function draftProblem(draft: GameDraft): string | null {
  const winnerScore = scoreOf(draft.winnerScore);
  const loserScore = scoreOf(draft.loserScore);
  if (
    winnerScore !== null &&
    loserScore !== null &&
    winnerScore <= loserScore
  ) {
    return "이긴 쪽 스코어가 진 쪽보다 커야 해요";
  }
  return null;
}

export function draftReady(draft: GameDraft) {
  return (
    draft.winnerIds.length > 0 &&
    draft.loserIds.length > 0 &&
    draftProblem(draft) === null
  );
}

export function draftInput(draft: GameDraft): GameInput {
  return {
    winnerIds: draft.winnerIds,
    loserIds: draft.loserIds,
    winnerScore: scoreOf(draft.winnerScore),
    loserScore: scoreOf(draft.loserScore),
  };
}

/** 같은 내용이면 true (수정 시트에서 바꾼 것이 없을 때) */
export function sameDraft(a: GameDraft, b: GameDraft) {
  const sameIds = (x: string[], y: string[]) =>
    x.length === y.length && x.every((id) => y.includes(id));
  return (
    sameIds(a.winnerIds, b.winnerIds) &&
    sameIds(a.loserIds, b.loserIds) &&
    a.winnerScore === b.winnerScore &&
    a.loserScore === b.loserScore
  );
}

/** 고른 플레이어를 넣거나 뺍니다. 한쪽 정원이 차 있으면 단식은 바꾸고, 복식은 그대로 둡니다. */
export function togglePlayer(ids: string[], userId: string, max: number) {
  if (ids.includes(userId)) return ids.filter((id) => id !== userId);
  if (ids.length < max) return [...ids, userId];
  return max === 1 ? [userId] : ids;
}
