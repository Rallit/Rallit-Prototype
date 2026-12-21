import { useId, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { listNotifications, markNotificationRead } from "@/apis/notifications";
import type { AppNotification } from "@/apis/notifications.types";
import { StatusMessage } from "@/components/common/StatusMessage";
import { NotificationFilterChips } from "@/components/notification/NotificationFilterChips";
import { NotificationSections } from "@/components/notification/NotificationSections";
import { Checkbox } from "@/design-system/Checkbox";
import { Header } from "@/design-system/Header";
import { PageLayout } from "@/design-system/PageLayout";
import { SERVICE_HOME_PATH } from "@/features/auth/paths";
import {
  filterNotifications,
  groupNotifications,
  notificationTarget,
  type NotificationFilter,
} from "@/features/notification/list";
import { useAsyncResource } from "@/hooks/useAsyncResource";
import { useAuthContext } from "@/hooks/useAuthContext";

// HOME-05-01 알림 목록, HOME-05-02 알림 없음 화면입니다.
// 알림을 누르면 읽음으로 표시하고 알림 이동 표(HOME-05-03)의 화면으로 갑니다.
export default function NotificationsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const unreadId = useId();
  const { authState } = useAuthContext();
  const userId =
    authState.status === "authenticated" ? authState.user.id : null;
  const [resource, reload] = useAsyncResource(userId, listNotifications);
  const [filter, setFilter] = useState<NotificationFilter>("ALL");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [readIds, setReadIds] = useState<ReadonlySet<string>>(new Set());

  function open(item: AppNotification) {
    if (item.readAt === null && !readIds.has(item.id)) {
      setReadIds((current) => new Set(current).add(item.id));
      // 읽음 표시는 기다리지 않고, 실패해도 알림이 가리키는 화면으로는 보냅니다.
      void markNotificationRead(item.id).catch(() => undefined);
    }
    const target = notificationTarget(item);
    if (target) void navigate(target);
  }

  // 방금 누른 알림은 다시 불러오기 전에도 읽음으로 보이게 합니다.
  const visible =
    resource.status === "ready"
      ? filterNotifications(
          resource.data.map((item) =>
            readIds.has(item.id) && item.readAt === null
              ? { ...item, readAt: new Date().toISOString() }
              : item,
          ),
          filter,
          unreadOnly,
        )
      : [];
  const sections = groupNotifications(visible);

  return (
    <PageLayout
      header={
        <>
          <Header
            variant="subpage"
            title="알림"
            onBack={() =>
              location.key === "default"
                ? void navigate(SERVICE_HOME_PATH, { replace: true })
                : void navigate(-1)
            }
          />
          <NotificationFilterChips value={filter} onChange={setFilter} />
        </>
      }
    >
      <div className="flex justify-end">
        <div className="flex items-center gap-micro">
          <Checkbox
            id={unreadId}
            checked={unreadOnly}
            onChange={(event) => setUnreadOnly(event.currentTarget.checked)}
          />
          <label
            htmlFor={unreadId}
            className="typography-label-r-medium text-fg-neutral-secondary"
          >
            읽지않음
          </label>
        </div>
      </div>
      {resource.status === "loading" ? (
        <StatusMessage kind="loading" />
      ) : resource.status === "error" ? (
        <div className="pt-inset-medium">
          <StatusMessage
            kind="error"
            message={resource.message}
            onRetry={reload}
          />
        </div>
      ) : sections.length === 0 ? (
        <div className="mt-[148px] flex h-[120px] items-center justify-center">
          <p className="typography-body-regular m-0 w-[280px] text-center text-fg-neutral-tertiary">
            도착한 알림이 없어요.
          </p>
        </div>
      ) : (
        <div className="pt-inset-medium pb-inset-extra-large">
          <NotificationSections sections={sections} onOpen={open} />
        </div>
      )}
    </PageLayout>
  );
}
