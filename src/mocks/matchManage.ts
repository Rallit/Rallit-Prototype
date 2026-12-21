import type { MatchApplicant } from "@/apis/matchManage.types";

// Supabase가 없을 때 내가 연 매치(mocks/matches.ts의 mock-match-hosting) 화면이 한 번 그려질 정도의
// 신청자와 참가자입니다. 닉네임은 지어낸 값입니다.

function minutesAgo(minutes: number) {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString();
}

export function mockMatchApplicants(): Record<string, MatchApplicant[]> {
  return {
    "mock-match-hosting": [
      {
        userId: "mock-user",
        nickname: "테니스곰123",
        gender: "MALE",
        ntrp: "3.0",
        tennisStartedOn: "2023-03-01",
        status: "CONFIRMED",
        source: "HOST",
        statusChangedAt: minutesAgo(2880),
      },
      {
        userId: "mock-player-1",
        nickname: "민준",
        gender: "MALE",
        ntrp: "3.0",
        tennisStartedOn: "2022-05-01",
        status: "CONFIRMED",
        source: "APPLICATION",
        statusChangedAt: minutesAgo(600),
      },
      {
        userId: "mock-player-3",
        nickname: "서아",
        gender: "FEMALE",
        ntrp: "2.5",
        tennisStartedOn: "2023-04-01",
        status: "PENDING",
        source: "APPLICATION",
        statusChangedAt: minutesAgo(120),
      },
      {
        userId: "mock-player-4",
        nickname: "예준",
        gender: "MALE",
        ntrp: "3.0",
        tennisStartedOn: "2022-02-01",
        status: "PENDING",
        source: "APPLICATION",
        statusChangedAt: minutesAgo(30),
      },
    ],
  };
}
