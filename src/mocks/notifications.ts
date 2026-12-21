import type { AppNotification } from "@/apis/notifications.types";

// Supabase가 없을 때 알림 목록이 한 번씩 그려질 정도의 최소 목 데이터입니다.
// 시각은 지금 기준으로 계산합니다. 오늘과 이전 구간은 늘 보이고, 사흘 전 알림은 목요일부터 일요일까지만
// 이번주 구간에 들어갑니다(이번주는 월요일부터 셉니다).

function minutesAgo(minutes: number) {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString();
}

export function mockNotifications(): AppNotification[] {
  return [
    {
      id: "mock-notification-1",
      category: "PARTICIPATION",
      type: "APPLICATION_ACCEPTED",
      title: "호스트가 신청을 수락했어요",
      body: "12.23(수) 14:00 망원한강공원 테니스장",
      actorId: "mock-player-1",
      matchId: "mock-match-confirmed",
      proposalId: null,
      readAt: null,
      createdAt: minutesAgo(10),
    },
    {
      id: "mock-notification-2",
      category: "RECOMMENDATION",
      type: "MATCH_RECOMMENDED",
      title: "새 매치 추천이 있어요",
      body: "12.24(목) 10:00 장충 테니스장 · 단식 · NTRP 무관",
      actorId: "mock-player-3",
      matchId: "mock-home-3",
      proposalId: null,
      readAt: null,
      createdAt: minutesAgo(25),
    },
    {
      id: "mock-notification-3",
      category: "PARTICIPATION",
      type: "MATCH_REMINDER",
      title: "내일 10시",
      body: "장충 테니스장",
      actorId: "mock-player-2",
      matchId: "mock-match-confirmed",
      proposalId: null,
      readAt: minutesAgo(5),
      createdAt: minutesAgo(40),
    },
    {
      id: "mock-notification-4",
      category: "HOSTING",
      type: "APPLICATION_RECEIVED",
      title: "지우님이 매치를 신청했어요",
      body: "12.22(화) 19:00 장충 테니스장",
      actorId: "mock-player-2",
      matchId: "mock-match-hosting",
      proposalId: null,
      readAt: null,
      createdAt: minutesAgo(60 * 24 * 3),
    },
    {
      id: "mock-notification-5",
      category: "HOSTING",
      type: "MATCH_CONFIRMED",
      title: "매치가 확정됐어요",
      body: "12.12(토) 18:00 장충 테니스장",
      actorId: null,
      matchId: "mock-match-hosting",
      proposalId: null,
      readAt: minutesAgo(60 * 24 * 9),
      createdAt: minutesAgo(60 * 24 * 10),
    },
  ];
}
