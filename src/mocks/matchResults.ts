import type { MatchCard, MatchPlayer } from "@/apis/matches.types";
import type {
  GameInput,
  GamePlayer,
  MatchGame,
  MatchGames,
  ResultTask,
} from "@/apis/matchResults.types";

// Supabase가 없을 때 결과 화면이 한 번씩 그려질 정도의 최소 목 데이터입니다.
// 풍성한 데이터는 Supabase DB의 시드(scripts/seed/player_tab_seed.sql, scripts/seed/result_seed.sql)에 있습니다.
// 게임 추가·수정·삭제는 새로고침하면 사라지는 메모리에만 반영합니다.

const HOUR = 60 * 60 * 1000;

/** 지금부터 hours시간 뒤의 정각 */
function hoursFromNow(hours: number) {
  const date = new Date(Date.now() + hours * HOUR);
  date.setMinutes(0, 0, 0);
  return date.toISOString();
}

/** 전체 앱 공통 migration에서 더한 칼럼의 기본값(성별 무관, 선호 나이대 없음, 취소 안 됨) */
function cardExtras(startsAt: string) {
  return {
    hostGender: null,
    sameGenderOnly: false,
    recruitMale: null,
    recruitFemale: null,
    preferredAgeGroups: [],
    recruitClosesAt: startsAt,
    cancelReason: null,
    cancelReasonDetail: null,
    canceledAt: null,
    courtAddress: null,
    courtLatitude: null,
    courtLongitude: null,
  } satisfies Partial<MatchCard>;
}

const ME: GamePlayer = { userId: "mock-user", nickname: "테니스곰123" };
const JIWOO: GamePlayer = { userId: "mock-player-4", nickname: "지우" };
const TAEYUN: GamePlayer = { userId: "mock-player-5", nickname: "태윤" };

const matchInfo = {
  matchType: "RANKING",
  format: "SINGLES",
  courtName: "망원한강공원 테니스장",
  courtDistrict: "마포구",
  feePerPerson: 12000,
  ntrpMin: 3,
  ntrpMax: 3,
} as const;

/** 결과 기록 목 경기: 기록 중인 경기 하나, 확정된 경기 하나 */
const resultMatches = [
  {
    matchId: "mock-result-input",
    startsHours: -24,
    endsHours: -22,
    opponent: JIWOO,
    confirmed: false,
  },
  {
    matchId: "mock-result-confirmed",
    startsHours: -100,
    endsHours: -98,
    opponent: TAEYUN,
    confirmed: true,
  },
] as const;

function findResultMatch(matchId: string) {
  return resultMatches.find((match) => match.matchId === matchId) ?? null;
}

/** 경기마다 기록된 게임. 처음 읽을 때 만듭니다. */
const gameStore = new Map<string, MatchGame[]>();
const forfeitStore = new Map<string, string[]>();
/** 게임이나 기권·노쇼가 바뀔 때마다 오르는 값 */
const versionStore = new Map<string, number>();
/** 결과 화면을 본 경기. 보기 전에는 결과 확인 할 일(CONFIRM)로 보여 줍니다. */
const readMatches = new Set<string>();
let nextGameId = 1;

function bumpVersion(matchId: string) {
  versionStore.set(matchId, (versionStore.get(matchId) ?? 0) + 1);
}

function storedGames(matchId: string, opponent: GamePlayer, endsAt: string) {
  const saved = gameStore.get(matchId);
  if (saved) return saved;
  const recordedAt = new Date(new Date(endsAt).getTime() + HOUR).toISOString();
  const games: MatchGame[] = [
    {
      id: `${matchId}-game-0`,
      winners: [ME],
      losers: [opponent],
      winnerScore: 6,
      loserScore: 4,
      updatedByNickname: opponent.nickname,
      updatedAt: recordedAt,
    },
  ];
  gameStore.set(matchId, games);
  return games;
}

function mockError(code: string, message: string) {
  return { code, message };
}

/** 상대가 게임을 기록해 둔 경기라 결과 화면을 보기 전까지 결과 확인 할 일로 보여 줍니다. */
export function mockResultTasks(): ResultTask[] {
  const match = resultMatches[0];
  if (readMatches.has(match.matchId)) return [];
  return [
    {
      ...matchInfo,
      task: "CONFIRM",
      matchId: match.matchId,
      resultId: null,
      disputeId: null,
      deadline: hoursFromNow(match.endsHours + 72),
      startsAt: hoursFromNow(match.startsHours),
      endsAt: hoursFromNow(match.endsHours),
      opponentNicknames: [match.opponent.nickname],
    },
  ];
}

/** 결과 기록 화면의 경기와 게임 목록. 목 경기가 아니면 null입니다. */
export function mockMatchGames(matchId: string): MatchGames | null {
  const match = findResultMatch(matchId);
  if (!match) return null;
  const endsAt = hoursFromNow(match.endsHours);
  const games = storedGames(matchId, match.opponent, endsAt);
  const deadline = hoursFromNow(match.endsHours + 72);
  readMatches.add(matchId);
  return {
    matchId,
    matchType: matchInfo.matchType,
    format: matchInfo.format,
    status: "OPEN",
    startsAt: hoursFromNow(match.startsHours),
    endsAt,
    courtName: matchInfo.courtName,
    deadline,
    confirmedAt: match.confirmed ? deadline : null,
    legacy: false,
    isParticipant: true,
    forfeitIds: forfeitStore.get(matchId) ?? [],
    players: [ME, match.opponent],
    games: [...games],
    myPoints: match.confirmed ? { outcome: "WIN", points: 4 } : null,
    version: versionStore.get(matchId) ?? 0,
  };
}

function players(matchId: string) {
  const match = findResultMatch(matchId);
  return match ? [ME, match.opponent] : [];
}

function toPlayers(matchId: string, ids: string[]) {
  const all = players(matchId);
  return ids.map(
    (id) =>
      all.find((player) => player.userId === id) ?? {
        userId: id,
        nickname: "알 수 없는 플레이어",
      },
  );
}

function conflict() {
  return mockError(
    "RL004",
    "다른 참가자가 먼저 고쳤어요. 최신 기록을 확인해 주세요.",
  );
}

function editableGames(matchId: string, expectedVersion?: number) {
  const data = mockMatchGames(matchId);
  if (!data) throw mockError("RL004", "매치를 찾지 못했어요.");
  if (data.confirmedAt) {
    throw mockError("RL003", "결과가 확정돼 더 고칠 수 없어요.");
  }
  if (expectedVersion !== undefined && expectedVersion !== data.version) {
    throw conflict();
  }
  return gameStore.get(matchId) ?? [];
}

function toGame(matchId: string, id: string, input: GameInput): MatchGame {
  return {
    id,
    winners: toPlayers(matchId, input.winnerIds),
    losers: toPlayers(matchId, input.loserIds),
    winnerScore: input.winnerScore,
    loserScore: input.loserScore,
    updatedByNickname: ME.nickname,
    updatedAt: new Date().toISOString(),
  };
}

/** 게임이 들어 있는 경기와 그 위치 */
function locateGame(gameId: string, expectedUpdatedAt: string) {
  for (const [matchId, games] of gameStore) {
    const index = games.findIndex((game) => game.id === gameId);
    if (index === -1) continue;
    editableGames(matchId);
    if (games[index].updatedAt !== expectedUpdatedAt) throw conflict();
    return { matchId, games, index };
  }
  throw mockError("RL004", "다른 참가자가 이 게임을 지웠어요.");
}

export function mockAddGame(
  matchId: string,
  expectedVersion: number,
  input: GameInput,
) {
  const games = editableGames(matchId, expectedVersion);
  const id = `mock-game-${nextGameId}`;
  nextGameId += 1;
  games.push(toGame(matchId, id, input));
  bumpVersion(matchId);
  return id;
}

export function mockUpdateGame(
  gameId: string,
  expectedUpdatedAt: string,
  input: GameInput,
) {
  const { matchId, games, index } = locateGame(gameId, expectedUpdatedAt);
  games[index] = toGame(matchId, gameId, input);
  bumpVersion(matchId);
  return games[index].updatedAt;
}

export function mockDeleteGame(gameId: string, expectedUpdatedAt: string) {
  const { matchId, games, index } = locateGame(gameId, expectedUpdatedAt);
  games.splice(index, 1);
  bumpVersion(matchId);
}

export function mockSetForfeits(
  matchId: string,
  expectedVersion: number,
  forfeitIds: string[],
) {
  editableGames(matchId, expectedVersion);
  forfeitStore.set(matchId, [...forfeitIds]);
  bumpVersion(matchId);
}

/** 결과 화면의 경기 정보 카드 */
export function mockResultMatchCards(): MatchCard[] {
  return resultMatches.map((match) => {
    const startsAt = hoursFromNow(match.startsHours);
    return {
      id: match.matchId,
      hostId: ME.userId,
      hostNickname: ME.nickname,
      matchType: matchInfo.matchType,
      format: matchInfo.format,
      startsAt,
      endsAt: hoursFromNow(match.endsHours),
      courtId: "c0000000-0000-4000-8000-000000000003",
      courtName: matchInfo.courtName,
      courtDistrict: matchInfo.courtDistrict,
      courtNote: null,
      feePerPerson: matchInfo.feePerPerson,
      capacity: 2,
      ntrpMin: matchInfo.ntrpMin,
      ntrpMax: matchInfo.ntrpMax,
      confirmedCount: 2,
      activeCount: 2,
      matchState: "FINISHED",
      ...cardExtras(startsAt),
    };
  });
}

export function mockMatchPlayers(matchId: string): MatchPlayer[] {
  return players(matchId).map((player) => ({ ...player }));
}
