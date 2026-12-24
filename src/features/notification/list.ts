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
import { seoulDateKey } from "@/features/player/format";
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

/** 서울 날짜로 며칠 전인지. 오늘이면 0 */
function daysAgo(iso: string, now: Date) {
  const today = Date.parse(seoulDateKey(now));
  const date = Date.parse(seoulDateKey(new Date(iso)));
  return Math.max(0, Math.round((today - date) / DAY));
}

/**
 * 오늘 / 이번주(1~6일 전) / 이전으로 나눕니다. 비어 있는 구간은 뺍니다. 순서는 그대로 둡니다.
 * 달력의 한 주가 아니라 오늘부터 며칠 전인지로 나눠서, 월요일에도 어제 알림이 이번주에 들어갑니다.
 */
export function groupNotifications(
  notifications: AppNotification[],
  now = new Date(),
): NotificationSection[] {
  const sections: NotificationSection[] = [
    { title: "오늘", items: [] },
    { title: "이번주", items: [] },
    { title: "이전", items: [] },
  ];
  for (const item of notifications) {
    const days = daysAgo(item.createdAt, now);
    sections[days === 0 ? 0 : days < 7 ? 1 : 2].items.push(item);
  }
  return sections.filter((section) => section.items.length > 0);
}

/** 오늘은 "방금", "10분", "3시간", 그 전은 "3일 전", 14일 전부터는 "2주 전" */
export function notificationTimeLabel(createdAt: string, now = new Date()) {
  const days = daysAgo(createdAt, now);
  if (days >= 14) return `${Math.floor(days / 7)}주 전`;
  if (days > 0) return `${days}일 전`;
  const minutes = Math.max(
    0,
    Math.floor((now.getTime() - new Date(createdAt).getTime()) / 60_000),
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
      return matchProgressPath(item.matchId);
    case "MATCH_RECOMMENDED":
      return matchDetailPath(item.matchId);
    // 끝난 경기의 결과 기록 요청(랭킹 매치 포함)과 결과 확정.
    // 결과는 게임 목록 화면 하나에서 기록하고 확인합니다(MCH-05). 확정되면 받은 포인트도 이 화면에 보입니다.
    case "RESULT_REQUESTED":
    case "RESULT_CONFIRMED":
      return resultInputPath(item.matchId);
    default:
      // 매치 확정, 취소, 경기 전날, 인원 미달·진행·마감·다시 모집 등 매치 상태 알림:
      // 내가 연 매치면 관리 화면(MCH-02), 추천이면 매치 상세, 아니면 내 신청 현황(MCH-03)
      if (item.category === "HOSTING") return matchManagePath(item.matchId);
      if (item.category === "RECOMMENDATION") {
        return matchDetailPath(item.matchId);
      }
      return matchProgressPath(item.matchId);
  }
}
