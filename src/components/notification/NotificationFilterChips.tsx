import { FilterChip } from "@/design-system/FilterChip";
import {
  notificationFilterOptions,
  type NotificationFilter,
} from "@/features/notification/list";

type NotificationFilterChipsProps = {
  value: NotificationFilter;
  onChange: (value: NotificationFilter) => void;
};

// 알림 목록 위에 붙어 있는 필터 칩 줄입니다(전체보기, 참가 매치, 내가 연 매치, 추천 매치).
export function NotificationFilterChips({
  value,
  onChange,
}: NotificationFilterChipsProps) {
  return (
    <div
      role="group"
      aria-label="알림 종류"
      className="flex gap-small overflow-x-auto px-inset-large py-inset-medium [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {notificationFilterOptions.map((option) => (
        <FilterChip
          key={option.value}
          label={option.label}
          selected={value === option.value}
          onClick={() => onChange(option.value)}
        />
      ))}
    </div>
  );
}
