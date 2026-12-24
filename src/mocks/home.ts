import type { FinishedMatch, MatchParticipant } from "@/apis/home.types";
import type { MatchCard } from "@/apis/matches.types";

// Supabase가 없을 때 홈과 매치 상세가 한 번씩 그려질 정도의 최소 목 데이터입니다.
// 풍성한 데이터는 Supabase DB의 시드 매치에 있습니다. 닉네임과 주소는 모두 지어낸 값입니다.

const HOUR = 60 * 60 * 1000;

/** 서울 기준 오늘부터 days일 뒤 hour시 정각 */
function seoulDayAt(days: number, hour: number) {
  const seoulNow = new Date(Date.now() + 9 * HOUR);
  return new Date(
    Date.UTC(
      seoulNow.getUTCFullYear(),
      seoulNow.getUTCMonth(),
      seoulNow.getUTCDate() + days,
      hour - 9,
    ),
  );
}

type MockMatchInput = Pick<
  MatchCard,
  | "id"
  | "hostId"
  | "hostNickname"
  | "matchType"
  | "format"
  | "courtName"
  | "courtDistrict"
  | "feePerPerson"
  | "capacity"
  | "ntrpMin"
  | "ntrpMax"
  | "activeCount"
> & {
  startsInDays: number;
  startHour: number;
  hostGender?: MatchCard["hostGender"];
  sameGenderOnly?: boolean;
};

function mockMatch(input: MockMatchInput): MatchCard {
  const start = seoulDayAt(input.startsInDays, input.startHour);
  const startsAt = start.toISOString();
  return {
    id: input.id,
    hostId: input.hostId,
    hostNickname: input.hostNickname,
    matchType: input.matchType,
    format: input.format,
    startsAt,
    endsAt: new Date(start.getTime() + 2 * HOUR).toISOString(),
    courtId: `court-${input.id}`,
    courtName: input.courtName,
    courtDistrict: input.courtDistrict,
    courtNote: null,
    feePerPerson: input.feePerPerson,
    capacity: input.capacity,
    ntrpMin: input.ntrpMin,
    ntrpMax: input.ntrpMax,
    confirmedCount: input.activeCount,
    activeCount: input.activeCount,
    matchState: "RECRUITING",
    hostGender: input.hostGender ?? "MALE",
    sameGenderOnly: input.sameGenderOnly ?? false,
    recruitMale: null,
    recruitFemale: null,
    preferredAgeGroups: [],
    recruitClosesAt: new Date(start.getTime() - 24 * HOUR).toISOString(),
    cancelReason: null,
    cancelReasonDetail: null,
    canceledAt: null,
    courtAddress: `서울특별시 ${input.courtDistrict} 테니스로 1`,
    courtLatitude: null,
    courtLongitude: null,
  };
}

export function mockHomeMatches(): MatchCard[] {
  return [
    mockMatch({
      id: "mock-home-1",
      hostId: "mock-player-1",
      hostNickname: "민준",
      matchType: "GENERAL",
      format: "MIXED_DOUBLES",
      courtName: "망원한강공원 테니스장",
      courtDistrict: "마포구",
      feePerPerson: 20000,
      capacity: 4,
      ntrpMin: 2,
      ntrpMax: null,
      activeCount: 2,
      startsInDays: 2,
      startHour: 19,
    }),
    mockMatch({
      id: "mock-home-2",
      hostId: "mock-player-2",
      hostNickname: "지우",
      matchType: "RANKING",
      format: "DOUBLES",
      courtName: "반포종합운동장 테니스장",
      courtDistrict: "서초구",
      feePerPerson: 15000,
      capacity: 4,
      ntrpMin: 3,
      ntrpMax: null,
      activeCount: 3,
      startsInDays: 3,
      startHour: 10,
      sameGenderOnly: true,
    }),
    mockMatch({
      id: "mock-home-3",
      hostId: "mock-player-3",
      hostNickname: "서연",
      matchType: "GENERAL",
      format: "SINGLES",
      courtName: "장충 테니스장",
      courtDistrict: "중구",
      feePerPerson: 10000,
      capacity: 2,
      ntrpMin: null,
      ntrpMax: null,
      activeCount: 1,
      startsInDays: 4,
      startHour: 7,
      hostGender: "FEMALE",
    }),
  ];
}

/** 종료 매치 목록. 결과 기록 목 경기(mocks/matchResults.ts)와 같은 매치라 눌러 볼 수 있습니다. */
export function mockFinishedMatches(): FinishedMatch[] {
  const hoursAgo = (hours: number) => {
    const date = new Date(Date.now() - hours * HOUR);
    date.setMinutes(0, 0, 0);
    return date;
  };
  const endsAt = hoursAgo(22);
  return [
    {
      matchId: "mock-result-input",
      matchType: "RANKING",
      format: "SINGLES",
      startsAt: hoursAgo(24).toISOString(),
      endsAt: endsAt.toISOString(),
      closesAt: new Date(endsAt.getTime() + 72 * HOUR).toISOString(),
      courtName: "망원한강공원 테니스장",
      feePerPerson: 12000,
      ntrpMin: 3,
      ntrpMax: 3,
      sameGenderOnly: false,
      hostGender: null,
    },
  ];
}

const mockNicknames: Record<string, string> = {
  "mock-player-1": "민준",
  "mock-player-2": "지우",
  "mock-player-3": "서연",
  "mock-player-4": "하린",
};

/** 매치 상세의 참가자. 호스트를 먼저 둡니다. */
export function mockMatchParticipants(match: MatchCard): MatchParticipant[] {
  const others = Object.keys(mockNicknames).filter(
    (userId) => userId !== match.hostId,
  );
  return [match.hostId, ...others]
    .slice(0, match.activeCount)
    .map((userId, index) => ({
      userId,
      nickname: mockNicknames[userId] ?? "플레이어",
      ntrp: index === 0 ? "3.0" : "2.5",
      tennisStartedOn: index === 0 ? "2022-03" : "2024-05",
      gender: index % 2 === 0 ? "MALE" : "FEMALE",
      isHost: userId === match.hostId,
    }));
}
