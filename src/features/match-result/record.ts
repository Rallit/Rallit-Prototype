import type { MatchFormat } from "@/apis/matches.types";
import type {
  GameInput,
  GameOutcome,
  GamePlayer,
  MatchGame,
  MatchGames,
} from "@/apis/matchResults.types";

// 결과 기록 화면의 상태 판단과 계산입니다.
// 포인트 규칙(회의 2026-12-18, 2026-12-23)은 DB의 private.record_game_points와 같습니다:
// 플레이어마다 자기가 뛴 게임의 승패 수를 비교해 승리 4, 무승부 2, 패배 1, 한 게임이라도 기권하면 -3,
// 게임 기록에 이름이 없으면 노쇼 -3. 게임이 하나도 없으면 무효라 포인트가 없습니다. 보너스는 없습니다.

/** 결과 기록 화면에서 지금 할 수 있는 일 */
export type RecordMode =
  /** 결과를 기록하지 않는 경기 (랠리 매치, 취소된 매치, 열리지 않은 매치) */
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
  const started = new Date(data.startsAt).getTime() <= now;
  if (started && data.players.length < 2 && data.games.length === 0) {
    return {
      kind: "blocked",
      title: "열리지 않은 매치예요",
      description: "함께할 사람이 모이지 않았어요.",
    };
  }
  if (data.confirmedAt) return { kind: "read-only", reason: "confirmed" };
  if (new Date(data.deadline).getTime() <= now) {
    return { kind: "read-only", reason: "confirming" };
  }
  if (!data.isParticipant) return { kind: "read-only", reason: "viewer" };
  if (!started) return { kind: "before-start" };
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
  /**
   * 확정된 결과. 확정 전이면 지금 기록대로 확정될 때의 결과입니다.
   * 게임이 하나도 없으면(무효) null
   */
  outcome: GameOutcome | null;
  /** 랭킹 포인트. 일반 매치와 무효는 null */
  points: number | null;
};

export function playerRecords(data: MatchGames): PlayerRecord[] {
  return data.players.map((player) => {
    const has = (side: GamePlayer[]) =>
      side.some((item) => item.userId === player.userId);
    const wins = data.games.filter((game) => has(game.winners)).length;
    const losses = data.games.filter((game) => has(game.losers)).length;
    const record = { ...player, wins, losses };

    // 확정된 랭킹 매치는 실제로 받은 포인트를 보여 줍니다.
    const recorded = data.playerPoints.find(
      (item) => item.userId === player.userId,
    );
    if (recorded) {
      return { ...record, outcome: recorded.outcome, points: recorded.points };
    }
    if (data.games.length === 0 || data.legacy) {
      return { ...record, outcome: null, points: null };
    }

    const forfeited =
      data.forfeitIds.includes(player.userId) ||
      data.games.some((game) => game.forfeitIds.includes(player.userId));
    let outcome: GameOutcome;
    if (wins + losses === 0) outcome = "NO_SHOW";
    else if (forfeited) outcome = "RETIRE_LOSS";
    else if (wins > losses) outcome = "WIN";
    else if (wins < losses) outcome = "LOSS";
    else outcome = "DRAW";
    return {
      ...record,
      outcome,
      points: data.matchType === "RANKING" ? pointsByOutcome[outcome] : null,
    };
  });
}

export type GameSide = "WIN" | "LOSE";

/** 시트에서 입력 중인 게임. 스코어는 입력칸의 글자 그대로입니다. */
export type GameDraft = {
  winnerIds: string[];
  loserIds: string[];
  /** 기권한 플레이어. 늘 loserIds에 있습니다. */
  forfeitIds: string[];
  winnerScore: string;
  loserScore: string;
};

export function emptyDraft(): GameDraft {
  return {
    winnerIds: [],
    loserIds: [],
    forfeitIds: [],
    winnerScore: "",
    loserScore: "",
  };
}

/** 고칠 게임의 입력값. 지금 참가자가 아닌 플레이어(참가 취소 등)는 빼서 다시 고르게 합니다. */
export function draftOf(game: MatchGame, players: GamePlayer[]): GameDraft {
  const current = (ids: string[]) =>
    ids.filter((id) => players.some((player) => player.userId === id));
  return {
    winnerIds: current(game.winners.map((player) => player.userId)),
    loserIds: current(game.losers.map((player) => player.userId)),
    forfeitIds: current(game.forfeitIds),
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

/**
 * 저장할 수 없으면 그 이유, 저장할 수 있으면 null. 플레이어를 다 고르지 않았으면 문구 없이 막습니다.
 * 앞서던 쪽이 기권할 수 있어, 기권이 있으면 스코어 크기는 보지 않습니다.
 */
export function draftProblem(draft: GameDraft): string | null {
  const winnerScore = scoreOf(draft.winnerScore);
  const loserScore = scoreOf(draft.loserScore);
  if (
    draft.forfeitIds.length === 0 &&
    winnerScore !== null &&
    loserScore !== null &&
    winnerScore <= loserScore
  ) {
    return "이긴 쪽 스코어가 진 쪽보다 커야 해요";
  }
  return null;
}

/**
 * 양쪽에 한 명 이상 있어야 저장할 수 있습니다. 단식은 기권한 플레이어만 골라도 이긴 쪽이 정해집니다.
 * 복식에서 이긴 쪽을 비운 채 저장하면 기록에 이름이 없는 참가자가 모두 노쇼가 되므로 막습니다.
 */
export function draftReady(draft: GameDraft, playerIds: string[], max: number) {
  const { winnerIds, loserIds } = draftInput(draft, playerIds, max);
  return (
    winnerIds.length > 0 && loserIds.length > 0 && draftProblem(draft) === null
  );
}

/** 저장할 값. 기권만 고르고 이긴 쪽을 비워 뒀는데 들어갈 플레이어가 정해져 있으면 채웁니다. */
export function draftInput(
  draft: GameDraft,
  playerIds: string[],
  max: number,
): GameInput {
  const filled =
    draft.winnerIds.length === 0 ? fillByForfeit(draft, playerIds, max) : draft;
  return {
    winnerIds: filled.winnerIds,
    loserIds: filled.loserIds,
    forfeitIds: filled.forfeitIds,
    winnerScore: scoreOf(filled.winnerScore),
    loserScore: scoreOf(filled.loserScore),
  };
}

/** 같은 내용이면 true (수정 시트에서 바꾼 것이 없을 때) */
export function sameDraft(a: GameDraft, b: GameDraft) {
  const sameIds = (x: string[], y: string[]) =>
    x.length === y.length && x.every((id) => y.includes(id));
  return (
    sameIds(a.winnerIds, b.winnerIds) &&
    sameIds(a.loserIds, b.loserIds) &&
    sameIds(a.forfeitIds, b.forfeitIds) &&
    a.winnerScore === b.winnerScore &&
    a.loserScore === b.loserScore
  );
}

/** 고른 플레이어를 넣거나 뺍니다. 한쪽 정원이 차 있으면 단식은 바꾸고, 복식은 그대로 둡니다. */
function togglePlayer(ids: string[], userId: string, max: number) {
  if (ids.includes(userId)) return ids.filter((id) => id !== userId);
  if (ids.length < max) return [...ids, userId];
  return max === 1 ? [userId] : ids;
}

/**
 * 기권이 있을 때, 남은 플레이어가 갈 자리가 하나로 정해지면 채웁니다.
 * - 한쪽이 다 찼고 남은 플레이어가 다른 쪽에 모두 들어가면 다른 쪽에 넣습니다.
 * - 이긴 쪽이 비었고 남은 플레이어가 한 명이면 이긴 쪽에 넣습니다.
 * 복식에서 기권한 플레이어의 짝을 아직 모르면 채우지 않고 직접 고르게 둡니다.
 */
function fillByForfeit(
  draft: GameDraft,
  playerIds: string[],
  max: number,
): GameDraft {
  if (draft.forfeitIds.length === 0) return draft;
  const { winnerIds, loserIds } = draft;
  const rest = playerIds.filter(
    (id) => !winnerIds.includes(id) && !loserIds.includes(id),
  );
  if (rest.length === 0) return draft;
  if (
    (loserIds.length >= max && winnerIds.length + rest.length <= max) ||
    (winnerIds.length === 0 && rest.length === 1)
  ) {
    return { ...draft, winnerIds: [...winnerIds, ...rest] };
  }
  if (winnerIds.length >= max && loserIds.length + rest.length <= max) {
    return { ...draft, loserIds: [...loserIds, ...rest] };
  }
  return draft;
}

/** WIN, LOSE 메뉴에서 플레이어를 눌렀을 때. 진 쪽에서 빠진 플레이어는 기권도 풀립니다. */
export function toggleSidePlayer(
  draft: GameDraft,
  side: GameSide,
  userId: string,
  playerIds: string[],
  max: number,
): GameDraft {
  const key = side === "WIN" ? "winnerIds" : "loserIds";
  const next = { ...draft, [key]: togglePlayer(draft[key], userId, max) };
  next.forfeitIds = next.forfeitIds.filter((id) => next.loserIds.includes(id));
  // 뺄 때는 채우지 않습니다(뺀 플레이어가 바로 다시 들어가지 않게).
  return draft[key].includes(userId)
    ? next
    : fillByForfeit(next, playerIds, max);
}

/** 기권 메뉴에서 고를 수 있는 플레이어인지. 양쪽이 다 찼으면 이 게임을 뛴 플레이어만 고릅니다. */
export function canForfeit(draft: GameDraft, userId: string, max: number) {
  return (
    draft.winnerIds.includes(userId) ||
    draft.loserIds.includes(userId) ||
    draft.loserIds.length < max ||
    draft.winnerIds.length < max
  );
}

/**
 * 기권 메뉴에서 플레이어를 눌렀을 때. 기권한 플레이어는 LOSE, 반대쪽은 WIN이 됩니다.
 * - 이미 LOSE에 있으면 그대로 두고, WIN에 있으면 양쪽을 통째로 바꿉니다(스코어도 함께).
 * - 어느 쪽에도 없으면 LOSE에 넣습니다. LOSE가 다 찼으면 그쪽이 상대이므로 양쪽을 바꾼 뒤 넣습니다.
 * - 다시 누르면 기권만 풀고 양쪽 플레이어는 그대로 둡니다.
 */
export function toggleForfeit(
  draft: GameDraft,
  userId: string,
  playerIds: string[],
  max: number,
): GameDraft {
  if (draft.forfeitIds.includes(userId)) {
    return {
      ...draft,
      forfeitIds: draft.forfeitIds.filter((id) => id !== userId),
    };
  }
  if (!canForfeit(draft, userId, max)) return draft;

  const lost = draft.loserIds.includes(userId);
  const swap =
    !lost && (draft.winnerIds.includes(userId) || draft.loserIds.length >= max);
  const sides = swap
    ? {
        winnerIds: draft.loserIds,
        loserIds: draft.winnerIds,
        winnerScore: draft.loserScore,
        loserScore: draft.winnerScore,
      }
    : draft;
  const loserIds = sides.loserIds.includes(userId)
    ? sides.loserIds
    : [...sides.loserIds, userId];
  return fillByForfeit(
    {
      ...draft,
      ...sides,
      loserIds,
      forfeitIds: [
        ...draft.forfeitIds.filter((id) => loserIds.includes(id)),
        userId,
      ],
    },
    playerIds,
    max,
  );
}
