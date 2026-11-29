import type { Court, MatchCard, MyMatch } from "@/apis/matches.types";

// Supabase가 없을 때 매치 화면이 한 번씩 그려질 정도의 최소 목 데이터입니다.
// 풍성한 데이터는 Supabase DB의 시드(scripts/seed/player_tab_seed.sql)에 있습니다.
// 시각은 지금을 기준으로 계산해서 기한이 항상 미래에 있게 합니다.

/** 지금부터 hours시간 뒤의 정각 */
function hoursFromNow(hours: number) {
  const date = new Date(Date.now() + hours * 60 * 60 * 1000);
  date.setMinutes(0, 0, 0);
  return date.toISOString();
}

export const mockCourts: Court[] = [
  {
    id: "c0000000-0000-4000-8000-000000000001",
    name: "반포종합운동장 테니스장",
    district: "서초구",
  },
  {
    id: "c0000000-0000-4000-8000-000000000002",
    name: "장충 테니스장",
    district: "중구",
  },
  {
    id: "c0000000-0000-4000-8000-000000000003",
    name: "망원한강공원 테니스장",
    district: "마포구",
  },
];

export function mockOpenMatches(): MatchCard[] {
  return [
    {
      id: "mock-match-open-1",
      hostId: "mock-player-1",
      hostNickname: "민준",
      matchType: "RANKING",
      format: "SINGLES",
      startsAt: hoursFromNow(40),
      endsAt: hoursFromNow(42),
      courtId: mockCourts[2].id,
      courtName: mockCourts[2].name,
      courtDistrict: mockCourts[2].district,
      courtNote: null,
      feePerPerson: 12000,
      capacity: 2,
      ntrpMin: 3,
      ntrpMax: 3,
      confirmedCount: 1,
      activeCount: 1,
      matchState: "RECRUITING",
    },
  ];
}

export function mockMyMatches(): MyMatch[] {
  return [
    {
      id: "mock-match-payment",
      hostId: "mock-player-2",
      hostNickname: "지우",
      matchType: "RANKING",
      format: "SINGLES",
      startsAt: hoursFromNow(36),
      endsAt: hoursFromNow(38),
      courtId: mockCourts[0].id,
      courtName: mockCourts[0].name,
      courtDistrict: mockCourts[0].district,
      courtNote: null,
      feePerPerson: 10000,
      capacity: 2,
      ntrpMin: 3,
      ntrpMax: 3,
      confirmedCount: 1,
      activeCount: 2,
      matchState: "RECRUITING",
      myStatus: "PAYMENT_PENDING",
      mySource: "APPLICATION",
      isHost: false,
      paymentDueAt: hoursFromNow(20),
      paidAt: null,
      statusChangedAt: hoursFromNow(-1),
    },
    {
      id: "mock-match-pending",
      hostId: "mock-player-3",
      hostNickname: "서아",
      matchType: "GENERAL",
      format: "DOUBLES",
      startsAt: hoursFromNow(60),
      endsAt: hoursFromNow(62),
      courtId: mockCourts[1].id,
      courtName: mockCourts[1].name,
      courtDistrict: mockCourts[1].district,
      courtNote: null,
      feePerPerson: 12000,
      capacity: 4,
      ntrpMin: 2.5,
      ntrpMax: null,
      confirmedCount: 3,
      activeCount: 3,
      matchState: "RECRUITING",
      myStatus: "PENDING",
      mySource: "APPLICATION",
      isHost: false,
      paymentDueAt: null,
      paidAt: null,
      statusChangedAt: hoursFromNow(-3),
    },
    {
      id: "mock-match-rejected",
      hostId: "mock-player-1",
      hostNickname: "민준",
      matchType: "GENERAL",
      format: "SINGLES",
      startsAt: hoursFromNow(-70),
      endsAt: hoursFromNow(-68),
      courtId: mockCourts[2].id,
      courtName: mockCourts[2].name,
      courtDistrict: mockCourts[2].district,
      courtNote: null,
      feePerPerson: 10000,
      capacity: 2,
      ntrpMin: 3,
      ntrpMax: 3,
      confirmedCount: 1,
      activeCount: 1,
      matchState: "FINISHED",
      myStatus: "REJECTED",
      mySource: "APPLICATION",
      isHost: false,
      paymentDueAt: null,
      paidAt: null,
      statusChangedAt: hoursFromNow(-90),
    },
  ];
}
