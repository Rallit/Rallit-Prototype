import { supabase } from "@/lib/supabase";
import { mockNotifications } from "@/mocks/notifications";
import type {
  AppNotification,
  NotificationCategory,
  NotificationType,
} from "./notifications.types";

// 앱 안 알림 목록(HOME-05)입니다. 알림은 DB 트리거가 만들고, 화면은 읽고 읽음 처리만 합니다.
// Supabase가 연결되지 않았으면 목 데이터로 동작하고, 새로고침하면 읽음 표시가 사라집니다.

/** 알림 목록은 최근 30일, 100개까지 보여 줍니다. */
const NOTIFICATION_DAYS = 30;
const NOTIFICATION_LIMIT = 100;

type NotificationRow = {
  id: string;
  category: NotificationCategory;
  type: NotificationType;
  title: string;
  body: string;
  actor_id: string | null;
  match_id: string | null;
  proposal_id: string | null;
  read_at: string | null;
  created_at: string;
};

function toNotification(row: NotificationRow): AppNotification {
  return {
    id: row.id,
    category: row.category,
    type: row.type,
    title: row.title,
    body: row.body,
    actorId: row.actor_id,
    matchId: row.match_id,
    proposalId: row.proposal_id,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}

let mockList = mockNotifications();

/** 최근 30일의 내 알림. 최근 순입니다. */
export async function listNotifications(): Promise<AppNotification[]> {
  const since = new Date(
    Date.now() - NOTIFICATION_DAYS * 86_400_000,
  ).toISOString();
  if (!supabase) return mockList.filter((item) => item.createdAt > since);

  const { data, error } = await supabase
    .from("notifications")
    .select(
      "id, category, type, title, body, actor_id, match_id, proposal_id, read_at, created_at",
    )
    .gt("created_at", since)
    .order("created_at", { ascending: false })
    .limit(NOTIFICATION_LIMIT);
  if (error) throw error;
  return (data as NotificationRow[]).map(toNotification);
}

/** 알림을 눌렀을 때 읽음으로 표시합니다. 이미 읽은 알림은 그대로 둡니다. */
export async function markNotificationRead(id: string): Promise<void> {
  const readAt = new Date().toISOString();
  if (!supabase) {
    mockList = mockList.map((item) =>
      item.id === id && item.readAt === null ? { ...item, readAt } : item,
    );
    return;
  }

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: readAt })
    .eq("id", id)
    .is("read_at", null);
  if (error) throw error;
}
