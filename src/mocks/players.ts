import type {
  PlayerProfile,
  PlayerRecentMatch,
  PlayerStats,
  ProposalPlayer,
  RecentPartner,
} from "@/apis/players.types";

// Supabase가 없을 때 플레이어 화면이 한 번씩 그려질 정도의 최소 목 데이터입니다.
// 풍성한 데이터는 Supabase DB의 시드(scripts/seed/player_tab_seed.sql)에 있습니다.
// 닉네임은 모두 지어낸 값입니다. "mock-user"는 목 로그인 사용자(src/mocks/authUser.ts)입니다.

/** 지금부터 hours시간 뒤의 정각 */
function hoursFromNow(hours: number) {
  const date = new Date(Date.now() + hours * 60 * 60 * 1000);
  date.setMinutes(0, 0, 0);
  return date.toISOString();
}

export const mockPlayerProfiles: PlayerProfile[] = [
  {
    userId: "mock-user",
    nickname: "테니스곰123",
    ntrp: "3.0",
    tennisStartedOn: "2023-03",
    onboardingCompleted: true,
    activityDistricts: [],
    preferredTimeSlots: [],
    preferredFormats: [],
    acceptsProposals: false,
    profileCompleted: false,
    gender: "MALE",
    ageGroup: "THIRTIES",
    sameGenderOnly: false,
  },
  {
    userId: "mock-player-1",
    nickname: "민준",
    ntrp: "3.0",
    tennisStartedOn: "2022-05",
    onboardingCompleted: true,
    activityDistricts: ["마포구"],
    preferredTimeSlots: ["WEEKDAY_AFTERNOON"],
    preferredFormats: ["SINGLES"],
    acceptsProposals: true,
    profileCompleted: true,
    gender: "MALE",
    ageGroup: "TWENTIES",
    sameGenderOnly: false,
  },
  {
    userId: "mock-player-2",
    nickname: "지우",
    ntrp: "3.0",
    tennisStartedOn: "2022-09",
    onboardingCompleted: true,
    activityDistricts: ["서초구", "강남구"],
    preferredTimeSlots: ["WEEKEND_MORNING"],
    preferredFormats: ["SINGLES", "RALLY"],
    acceptsProposals: true,
    profileCompleted: true,
    gender: "FEMALE",
    ageGroup: "THIRTIES",
    sameGenderOnly: false,
  },
  {
    userId: "mock-player-3",
    nickname: "서아",
    ntrp: "2.5",
    tennisStartedOn: "2023-04",
    onboardingCompleted: true,
    activityDistricts: ["마포구", "용산구"],
    preferredTimeSlots: ["WEEKDAY_AFTERNOON", "WEEKEND_AFTERNOON"],
    preferredFormats: ["SINGLES"],
    acceptsProposals: true,
    profileCompleted: true,
    gender: "FEMALE",
    ageGroup: "TWENTIES",
    sameGenderOnly: false,
  },
];

export const mockProposalPlayers: ProposalPlayer[] = mockPlayerProfiles
  .filter((player) => player.acceptsProposals)
  .map((player, index) => ({
    userId: player.userId,
    nickname: player.nickname,
    ntrp: player.ntrp,
    tennisStartedOn: player.tennisStartedOn,
    activityDistricts: player.activityDistricts,
    preferredTimeSlots: player.preferredTimeSlots,
    preferredFormats: player.preferredFormats,
    monthRank: index === 0 ? 4 : null,
    similarLevel: true,
    sameArea: false,
    timeMatch: false,
  }));

export function mockRecentPartners(): RecentPartner[] {
  return [
    {
      userId: "mock-player-2",
      nickname: "지우",
      ntrp: "3.0",
      tennisStartedOn: "2022-09",
      acceptsProposals: true,
      monthRank: 9,
      lastPlayedAt: hoursFromNow(-30),
    },
  ];
}

export function mockPlayerStats(userId: string): PlayerStats {
  return {
    userId,
    monthRank: 4,
    monthPoints: 38,
    monthRankChange: 2,
    monthWins: 10,
    monthLosses: 6,
    monthMatches: 16,
    weekRank: 3,
    weekPoints: 11,
    lastMonthRank: 3,
    myWinsAgainst: 1,
    myLossesAgainst: 1,
    reviewCount: 12,
    reviewTagCounts: { PUNCTUAL: 7, LONG_RALLY: 5, GOOD_MANNERS: 4 },
  };
}

export function mockPlayerRecentMatches(): PlayerRecentMatch[] {
  return [
    {
      matchId: "mock-recent-1",
      playedAt: hoursFromNow(-72),
      matchType: "RANKING",
      format: "SINGLES",
      outcome: "WIN",
      myGames: [6],
      opponentGames: [4],
      opponentNicknames: ["지우"],
      participantCount: 2,
    },
    {
      matchId: "mock-recent-2",
      playedAt: hoursFromNow(-200),
      matchType: "GENERAL",
      format: "DOUBLES",
      outcome: "PARTICIPATION",
      myGames: null,
      opponentGames: null,
      opponentNicknames: [],
      participantCount: 4,
    },
  ];
}
