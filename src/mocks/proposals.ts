import type {
  MatchProposal,
  ProposalParticipant,
} from "@/apis/proposals.types";

// Supabase가 없을 때 소셜 화면의 받은 제안·보낸 제안이 한 번씩 그려질 정도의 최소 목 데이터입니다.
// 풍성한 데이터는 Supabase DB의 시드(scripts/seed/social_seed.sql)에 있습니다.
// 닉네임은 모두 지어낸 값입니다. "mock-user"는 목 로그인 사용자(src/mocks/authUser.ts)입니다.

/** 지금부터 hours시간 뒤의 정각 */
function hoursFromNow(hours: number) {
  const date = new Date(Date.now() + hours * 60 * 60 * 1000);
  date.setMinutes(0, 0, 0);
  return date.toISOString();
}

/** 지금부터 minutes분 뒤 */
function minutesFromNow(minutes: number) {
  return new Date(Date.now() + minutes * 60 * 1000).toISOString();
}

const me: ProposalParticipant = {
  userId: "mock-user",
  nickname: "테니스곰123",
  ntrp: "3.0",
  tennisStartedOn: "2023-03",
  monthRank: null,
  isHost: true,
};

function host(
  userId: string,
  nickname: string,
  monthRank: number | null,
): ProposalParticipant {
  return {
    userId,
    nickname,
    ntrp: "3.0",
    tennisStartedOn: "2022-05",
    monthRank,
    isHost: true,
  };
}

export function mockProposals(): MatchProposal[] {
  const base = {
    mode: "NEW_MATCH",
    matchId: null,
    courtId: "c0000000-0000-4000-8000-000000000001",
    courtName: "반포종합운동장 테니스장",
    courtDistrict: "서초구",
    courtAddress: null,
    courtNote: null,
    feePerPerson: 10000,
    ntrpMin: 3,
    ntrpMax: 3,
    capacity: 2,
    activeCount: 1,
    recruitClosesAt: null,
    counterpartTennisStartedOn: "2022-05",
    counterpartGender: "MALE",
    counterpartAgeGroup: "TWENTIES",
  } as const;

  return [
    {
      ...base,
      id: "mock-proposal-received",
      direction: "RECEIVED",
      status: "PENDING",
      counterpartId: "mock-player-1",
      counterpartNickname: "민준",
      counterpartNtrp: "3.0",
      counterpartMonthRank: 4,
      senderId: "mock-player-1",
      participants: [host("mock-player-1", "민준", 4)],
      matchType: "RANKING",
      format: "SINGLES",
      startsAt: hoursFromNow(60),
      endsAt: hoursFromNow(62),
      message: "캔볼 포함입니다",
      respondBy: minutesFromNow(40),
      respondedAt: null,
      createdAt: hoursFromNow(-20),
    },
    {
      ...base,
      id: "mock-proposal-received-2",
      direction: "RECEIVED",
      status: "PENDING",
      mode: "EXISTING_MATCH",
      matchId: "mock-open-match-proposal",
      counterpartId: "mock-player-3",
      counterpartNickname: "서아",
      counterpartNtrp: "2.5",
      counterpartMonthRank: null,
      counterpartGender: "FEMALE",
      senderId: "mock-player-3",
      capacity: 4,
      activeCount: 2,
      recruitClosesAt: hoursFromNow(40),
      participants: [
        host("mock-player-3", "서아", null),
        { ...host("mock-player-2", "지우", 9), isHost: false },
      ],
      matchType: "GENERAL",
      format: "DOUBLES",
      ntrpMin: 2.5,
      ntrpMax: null,
      feePerPerson: 20000,
      startsAt: hoursFromNow(70),
      endsAt: hoursFromNow(72),
      message: null,
      respondBy: hoursFromNow(12),
      respondedAt: null,
      createdAt: hoursFromNow(-6),
    },
    {
      ...base,
      id: "mock-proposal-sent",
      direction: "SENT",
      status: "PENDING",
      counterpartId: "mock-player-2",
      counterpartNickname: "지우",
      counterpartNtrp: "3.0",
      counterpartMonthRank: 9,
      counterpartGender: "FEMALE",
      senderId: "mock-user",
      participants: [me],
      matchType: "GENERAL",
      format: "SINGLES",
      startsAt: hoursFromNow(90),
      endsAt: hoursFromNow(92),
      message: "시간 맞으면 같이 쳐요",
      respondBy: hoursFromNow(22),
      respondedAt: null,
      createdAt: hoursFromNow(-2),
    },
    {
      ...base,
      id: "mock-proposal-rejected",
      direction: "SENT",
      status: "REJECTED",
      counterpartId: "mock-player-3",
      counterpartNickname: "서아",
      counterpartNtrp: "2.5",
      counterpartMonthRank: null,
      counterpartGender: "FEMALE",
      senderId: "mock-user",
      participants: [me],
      matchType: "RALLY",
      format: "RALLY",
      startsAt: hoursFromNow(30),
      endsAt: hoursFromNow(32),
      message: null,
      respondBy: hoursFromNow(-24),
      respondedAt: hoursFromNow(-30),
      createdAt: hoursFromNow(-48),
    },
  ];
}
