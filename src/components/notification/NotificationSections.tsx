import type { AppNotification } from "@/apis/notifications.types";
import { Notification } from "@/design-system/Notification";
import {
  notificationTimeLabel,
  type NotificationSection,
} from "@/features/notification/list";

type NotificationSectionsProps = {
  sections: NotificationSection[];
  onOpen: (item: AppNotification) => void;
};

// 오늘·이번주·이전으로 나눈 알림 목록입니다. 안 읽은 알림은 회색 배경으로 보입니다.
export function NotificationSections({
  sections,
  onOpen,
}: NotificationSectionsProps) {
  const now = new Date();

  return (
    <div className="-mx-unit-16 flex flex-col gap-extra-large">
      {sections.map((section) => (
        <section key={section.title} className="flex flex-col gap-small">
          <h2 className="typography-label-r-regular m-0 px-inset-large text-fg-neutral-tertiary">
            {section.title}
          </h2>
          <ul className="m-0 flex list-none flex-col p-0">
            {section.items.map((item) => (
              <li key={item.id}>
                <Notification
                  title={item.title}
                  description={item.body}
                  time={notificationTimeLabel(item.createdAt, now)}
                  profile={item.actorId !== null}
                  isNew={item.readAt === null}
                  onClick={() => onOpen(item)}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
