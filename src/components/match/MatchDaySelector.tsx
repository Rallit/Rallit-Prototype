import { useId } from "react";
import { useHorizontalMouseDrag } from "@/hooks/useHorizontalMouseDrag";

// MCH-01-01 매치 현황의 날짜 줄(3157:22338).
// 디자인 시스템 DaySelector와 틀은 같고, '일정 있음' 표시만 Figma대로 다릅니다:
// 요일 아래 가운데 점(파랑), 고른 날은 라임 점. 디자인 시스템 파일은 고치지 않으므로 따로 둡니다.

export type MatchDayOption = {
  id: string;
  day: number;
  weekday: string;
  accessibleLabel: string;
  today: boolean;
  hasEvent: boolean;
};

type MatchDaySelectorProps = {
  monthLabel: string;
  days: readonly MatchDayOption[];
  selectedId: string;
  onSelect: (id: string) => void;
};

export function MatchDaySelector({
  monthLabel,
  days,
  selectedId,
  onSelect,
}: MatchDaySelectorProps) {
  const monthId = useId();
  const mouseDrag = useHorizontalMouseDrag();

  return (
    <div
      role="group"
      aria-labelledby={monthId}
      className="box-border flex w-full min-w-0 flex-col gap-medium rounded-lg border border-solid border-stroke-neutral-weak bg-neutral-default p-inset-medium shadow-toast"
    >
      <p
        id={monthId}
        className="typography-label-r-medium m-0 px-inset-small text-fg-neutral-secondary"
      >
        {monthLabel}
      </p>
      <div
        className="w-full overflow-x-auto scrollbar-none select-none"
        {...mouseDrag}
      >
        <div className="flex w-max gap-micro">
          {days.map((day) => (
            <MatchDayButton
              key={day.id}
              option={day}
              selected={day.id === selectedId}
              onClick={() => onSelect(day.id)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

type MatchDayButtonProps = {
  option: MatchDayOption;
  selected: boolean;
  onClick: () => void;
};

function MatchDayButton({ option, selected, onClick }: MatchDayButtonProps) {
  const { day, weekday, today, hasEvent, accessibleLabel } = option;
  const captionColor = selected
    ? "text-fg-neutral-inverse"
    : today
      ? "text-fg-accent-default"
      : "text-fg-neutral-tertiary";

  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-current={today ? "date" : undefined}
      aria-label={hasEvent ? `${accessibleLabel}, 일정 있음` : accessibleLabel}
      onClick={onClick}
      className={`relative box-border flex h-15 w-12 shrink-0 cursor-pointer appearance-none flex-col items-center rounded-md border-0 px-0 py-inset-small focus-visible:outline-offset-[-2px] ${
        selected
          ? "bg-secondary-default text-fg-neutral-inverse"
          : "bg-neutral-default text-fg-neutral-secondary"
      }`}
    >
      <span className="typography-label-l-medium">{day}</span>
      <span className={`typography-caption-r-medium ${captionColor}`}>
        {today ? "오늘" : weekday}
      </span>
      {hasEvent && (
        <span
          aria-hidden="true"
          className={`absolute top-[50px] left-1/2 size-2 -translate-x-1/2 rounded-pill ${
            selected ? "bg-primary-default" : "bg-fg-accent-default"
          }`}
        />
      )}
    </button>
  );
}
