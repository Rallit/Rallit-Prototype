import type { MatchProposal } from "@/apis/proposals.types";

// Supabase가 없을 때 소셜 화면의 받은 제안·보낸 제안이 한 번씩 그려질 정도의 최소 목 데이터입니다.
// 풍성한 데이터는 Supabase DB의 시드(scripts/seed/player_tab_seed.sql)에 있습니다.

/** 지금부터 hours시간 뒤의 정각 */
function hoursFromNow(hours: number) {
  const date = new Date(Date.now() + hours * 60 * 60 * 1000);
  date.setMinutes(0, 0, 0);
  return date.toISOString();
}

export function mockProposals(): MatchProposal[] {
  const base = {
    mode: "NEW_MATCH",
    matchId: null,
    courtId: "c0000000-0000-4000-8000-000000000001",
    courtName: "반포종합운동장 테니스장",
    courtDistrict: "서초구",
    courtNote: null,
    feePerPerson: 10000,
    ntrpMin: 3,
    ntrpMax: 3,
    counterpartTennisStartedOn: "2022-05",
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
      matchType: "RANKING",
      format: "SINGLES",
      startsAt: hoursFromNow(60),
      endsAt: hoursFromNow(62),
      message: "캔볼 포함입니다",
      respondBy: hoursFromNow(20),
      respondedAt: null,
      createdAt: hoursFromNow(-4),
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
