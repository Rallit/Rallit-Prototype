import type { MatchCard, MatchPlayer } from "@/apis/matches.types";
import type {
  MatchResultDetail,
  PointPreview,
  ResultTask,
} from "@/apis/matchResults.types";

// Supabase가 없을 때 결과 화면이 한 번씩 그려질 정도의 최소 목 데이터입니다.
// 풍성한 데이터는 Supabase DB의 시드(scripts/seed/player_tab_seed.sql)에 있습니다.

/** 지금부터 hours시간 뒤의 정각 */
function hoursFromNow(hours: number) {
  const date = new Date(Date.now() + hours * 60 * 60 * 1000);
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

const matchInfo = {
  matchType: "RANKING",
  format: "SINGLES",
  courtName: "망원한강공원 테니스장",
  courtDistrict: "마포구",
  feePerPerson: 12000,
  ntrpMin: 3,
  ntrpMax: 3,
} as const;

export function mockResultTasks(): ResultTask[] {
  return [
    {
      ...matchInfo,
      task: "INPUT",
      matchId: "mock-result-input",
      resultId: null,
      disputeId: null,
      deadline: hoursFromNow(50),
      startsAt: hoursFromNow(-24),
      endsAt: hoursFromNow(-22),
      opponentNicknames: ["지우"],
    },
    {
      ...matchInfo,
      task: "CONFIRM",
      matchId: "mock-result-confirm",
      resultId: "mock-result-1",
      disputeId: null,
      deadline: hoursFromNow(47),
      startsAt: hoursFromNow(-48),
      endsAt: hoursFromNow(-46),
      opponentNicknames: ["태윤"],
    },
  ];
}

export function mockMatchResult(matchId: string): MatchResultDetail | null {
  if (matchId !== "mock-result-confirm") return null;
  return {
    resultId: "mock-result-1",
    matchId,
    submittedBy: "mock-player-4",
    teamA: ["mock-player-4"],
    teamANicknames: ["태윤"],
    teamB: ["mock-user"],
    teamBNicknames: ["테니스곰123"],
    teamAGames: [6],
    teamBGames: [4],
    winnerTeam: "A",
    isRetired: false,
    status: "PENDING_CONFIRMATION",
    submittedAt: hoursFromNow(-1),
    confirmBy: hoursFromNow(47),
    confirmedAt: null,
    autoConfirmed: false,
    myTeam: "B",
    dispute: null,
  };
}

export function mockPointPreview(won: boolean): PointPreview {
  return {
    outcome: won ? "WIN" : "LOSS",
    basePoints: won ? 3 : 1,
    upsetBonus: won ? 1 : 0,
    points: won ? 4 : 1,
    capped: false,
    bonusBasis: "RANK",
    myRank: 12,
    opponentRank: 9,
    myNtrp: 3,
    opponentNtrp: 3,
  };
}

/** 결과 화면의 경기 정보 카드 */
export function mockResultMatchCards(): MatchCard[] {
  return mockResultTasks().map((task) => ({
    id: task.matchId,
    hostId: "mock-user",
    hostNickname: "테니스곰123",
    matchType: task.matchType,
    format: task.format,
    startsAt: task.startsAt,
    endsAt: task.endsAt,
    courtId: "c0000000-0000-4000-8000-000000000003",
    courtName: task.courtName,
    courtDistrict: task.courtDistrict,
    courtNote: null,
    feePerPerson: task.feePerPerson,
    capacity: 2,
    ntrpMin: task.ntrpMin,
    ntrpMax: task.ntrpMax,
    confirmedCount: 2,
    activeCount: 2,
    matchState: "FINISHED",
    ...cardExtras(task.startsAt),
  }));
}

export function mockMatchPlayers(matchId: string): MatchPlayer[] {
  const task = mockResultTasks().find((item) => item.matchId === matchId);
  if (!task) return [];
  return [
    { userId: "mock-user", nickname: "테니스곰123" },
    ...task.opponentNicknames.map((nickname, index) => ({
      userId: `mock-player-${index + 4}`,
      nickname,
    })),
  ];
}
