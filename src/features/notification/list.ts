import type {
  AppNotification,
  NotificationCategory,
} from "@/apis/notifications.types";
import {
  MATCH_WAITING_PATH,
  matchDetailPath,
  matchManagePath,
  matchProgressPath,
  resultInputPath,
} from "@/features/match/paths";
import {
  formatMonthDay,
  seoulDate,
  seoulDateKey,
} from "@/features/player/format";
import { receivedProposalPath } from "@/features/player/paths";

// 알림 목록(HOME-05-01)의 필터 칩, 구간(오늘·이번주·이전), 시간 글자, 누르면 갈 화면입니다.

export type NotificationFilter = "ALL" | NotificationCategory;

export const notificationFilterOptions: {
  value: NotificationFilter;
  label: string;
}[] = [
  { value: "ALL", label: "전체보기" },
  { value: "PARTICIPATION", label: "참가 매치" },
  { value: "HOSTING", label: "내가 연 매치" },
  { value: "RECOMMENDATION", label: "추천 매치" },
];

export function filterNotifications(
  notifications: AppNotification[],
  filter: NotificationFilter,
  unreadOnly: boolean,
) {
  return notifications.filter(
    (item) =>
      (filter === "ALL" || item.category === filter) &&
      (!unreadOnly || item.readAt === null),
  );
}

export type NotificationSection = {
  title: "오늘" | "이번주" | "이전";
  items: AppNotification[];
};

const DAY = 86_400_000;
const weekdays = ["월", "화", "수", "목", "금", "토", "일"];

/** 이번 주 월요일(서울 날짜). 예: "2026-12-21" */
function seoulWeekStart(now: Date) {
  const offset = weekdays.indexOf(seoulDate(now).weekday);
  return seoulDateKey(new Date(now.getTime() - Math.max(offset, 0) * DAY));
}

/** 오늘 / 이번주(월요일부터) / 이전으로 나눕니다. 비어 있는 구간은 뺍니다. 순서는 그대로 둡니다. */
export function groupNotifications(
  notifications: AppNotification[],
  now = new Date(),
): NotificationSection[] {
  const today = seoulDateKey(now);
  const weekStart = seoulWeekStart(now);
  const sections: NotificationSection[] = [
    { title: "오늘", items: [] },
    { title: "이번주", items: [] },
    { title: "이전", items: [] },
  ];
  for (const item of notifications) {
    const date = seoulDateKey(new Date(item.createdAt));
    const index = date === today ? 0 : date >= weekStart ? 1 : 2;
    sections[index].items.push(item);
  }
  return sections.filter((section) => section.items.length > 0);
}

/** 오늘 알림은 지난 시간("10분", "3시간"), 그 전은 날짜("11.23") */
export function notificationTimeLabel(createdAt: string, now = new Date()) {
  const created = new Date(createdAt);
  if (seoulDateKey(created) !== seoulDateKey(now)) {
    return formatMonthDay(createdAt);
  }
  const minutes = Math.max(
    0,
    Math.floor((now.getTime() - created.getTime()) / 60_000),
  );
  if (minutes < 1) return "방금";
  if (minutes < 60) return `${minutes}분`;
  return `${Math.floor(minutes / 60)}시간`;
}

/** 알림을 누르면 갈 화면(HOME-05-03 알림 이동 표). 갈 곳이 없으면 null */
export function notificationTarget(item: AppNotification): string | null {
  if (item.type === "PROPOSAL_RECEIVED") {
    return item.proposalId ? receivedProposalPath(item.proposalId) : null;
  }
  if (
    item.type === "APPLICATION_REJECTED" ||
    item.type === "APPLICATION_EXPIRED"
  ) {
    return MATCH_WAITING_PATH;
  }
  if (!item.matchId) return null;

  switch (item.type) {
    case "APPLICATION_RECEIVED":
      return matchManagePath(item.matchId);
    case "APPLICATION_ACCEPTED":
    case "MATCH_CANCELED":
      return matchProgressPath(item.matchId);
    case "MATCH_RECOMMENDED":
      return matchDetailPath(item.matchId);
    // 경기 결과 트랙이 만드는 알림: 결과 기록 요청은 결과 입력, 결과 확정은 랭킹 변동 화면
    // 결과는 게임 목록 화면 하나에서 기록하고 확인합니다(MCH-05). 확정되면 받은 포인트도 이 화면에 보입니다.
    case "RESULT_REQUESTED":
    case "RESULT_CONFIRMED":
      return resultInputPath(item.matchId);
    default:
      // 매치 확정, 경기 전날 알림, 다른 트랙이 더한 알림: 내가 연 매치면 관리 화면, 아니면 내 신청 현황
      if (item.category === "HOSTING") return matchManagePath(item.matchId);
      if (item.category === "RECOMMENDATION") {
        return matchDetailPath(item.matchId);
      }
      return matchProgressPath(item.matchId);
  }
}
