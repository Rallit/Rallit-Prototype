import type { MatchCard } from "@/apis/matches.types";
import type { MatchHistoryItem, MyAccount } from "@/apis/my.types";
import type { MyRefund } from "@/apis/refunds.types";

// Supabase가 없을 때 마이 탭 화면이 한 번씩 그려질 정도의 최소 목 데이터입니다.
// 풍성한 데이터는 실험용 DB의 시드(scripts/seed/my_seed.sql)에 있습니다.
// 닉네임과 코트 이름은 지어낸 값입니다. "mock-user"는 목 로그인 사용자입니다.

/** 지금부터 hours시간 뒤의 정각 */
function hoursFromNow(hours: number) {
  const date = new Date(Date.now() + hours * 60 * 60 * 1000);
  date.setMinutes(0, 0, 0);
  return date.toISOString();
}

function card(
  id: string,
  startsInHours: number,
  overrides: Partial<MatchCard>,
): MatchCard {
  const startsAt = hoursFromNow(startsInHours);
  return {
    id,
    hostId: "mock-player-1",
    hostNickname: "민준",
    matchType: "RANKING",
    format: "SINGLES",
    startsAt,
    endsAt: hoursFromNow(startsInHours + 2),
    courtId: "c0000000-0000-4000-8000-000000000003",
    courtName: "망원한강공원 테니스장",
    courtDistrict: "마포구",
    courtNote: null,
    feePerPerson: 10000,
    capacity: 2,
    ntrpMin: 2.5,
    ntrpMax: null,
    confirmedCount: 2,
    activeCount: 2,
    matchState: "FINISHED",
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
    ...overrides,
  };
}

export function mockMatchHistory(): MatchHistoryItem[] {
  return [
    {
      ...card("mock-my-hosted-1", 96, {
        hostId: "mock-user",
        hostNickname: "테니스곰123",
        matchType: "GENERAL",
        format: "DOUBLES",
        capacity: 4,
        confirmedCount: 2,
        activeCount: 2,
        feePerPerson: 20000,
        matchState: "RECRUITING",
      }),
      isHost: true,
      myStatus: "CONFIRMED",
      historyState: "ONGOING",
    },
    {
      ...card("mock-recent-1", -72, {}),
      isHost: false,
      myStatus: "CONFIRMED",
      historyState: "FINISHED",
    },
    {
      ...card("mock-my-canceled-1", -120, {
        matchState: "CANCELED",
        cancelReason: "WEATHER",
        canceledAt: hoursFromNow(-144),
      }),
      isHost: false,
      myStatus: "CANCELED",
      historyState: "CANCELED",
    },
    {
      ...card("mock-my-canceled-2", -168, {
        format: "MIXED_DOUBLES",
        capacity: 4,
        feePerPerson: 20000,
        ntrpMin: 2,
        matchState: "CANCELED",
        cancelReason: "COURT_CHANGED",
        canceledAt: hoursFromNow(-192),
      }),
      isHost: false,
      myStatus: "CANCELED",
      historyState: "CANCELED",
    },
  ];
}

/** 환불 관리(MY-01-06): 취소된 매치 두 건이 어제부터 환불 중인 모양 */
export function mockMyRefunds(): MyRefund[] {
  return mockMatchHistory()
    .filter((match) => match.historyState === "CANCELED")
    .map((match) => ({ match, requestedAt: hoursFromNow(-24) }));
}

export const mockMyAccount: MyAccount = {
  provider: "kakao",
  email: "test@example.com",
  createdAt: hoursFromNow(-24 * 30),
};

export function mockLastMatchAt(): string {
  return hoursFromNow(-72);
}
