import { useState } from "react";
import forwardIcon from "../../../assets/icons/forward.svg";
import { IconButton } from "@/design-system/IconButton";

const weekdays = ["월", "화", "수", "목", "금", "토", "일"];

type MultiDateCalendarProps = {
  /** 고른 날짜들. 예: ["2026-12-23"] */
  value: string[];
  onChange: (dates: string[]) => void;
  min: string;
  max: string;
  /** 고를 수 있는 날짜 수. 다 고르면 나머지 날짜를 누를 수 없습니다. */
  maxCount: number;
};

function toDateString(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function arrowColor(enabled: boolean) {
  return enabled ? "var(--fg-neutral-secondary)" : "var(--fg-neutral-subtle)";
}

// 일시 시트(HOME-01-02)의 달력입니다. 디자인 시스템 Calendar와 모양이 같고, 날짜를 여러 개 고릅니다.
// 디자인 시스템 Calendar는 하루만 고르므로 고치지 않고 여기에 따로 둡니다.
export function MultiDateCalendar({
  value,
  onChange,
  min,
  max,
  maxCount,
}: MultiDateCalendarProps) {
  const initial = value[0] ?? min;
  const [view, setView] = useState({
    year: Number(initial.slice(0, 4)),
    month: Number(initial.slice(5, 7)) - 1,
  });

  const firstWeekday = (new Date(view.year, view.month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
  const canPrev = toDateString(view.year, view.month, 1) > min;
  const canNext = toDateString(view.year, view.month, daysInMonth) < max;
  const cells = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  function move(offset: number) {
    setView(({ year, month }) => {
      const next = new Date(year, month + offset, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  }

  function toggle(date: string) {
    onChange(
      value.includes(date)
        ? value.filter((item) => item !== date)
        : [...value, date].sort(),
    );
  }

  return (
    <div className="flex flex-col gap-large px-inset-extra-large py-inset-large">
      <div className="flex items-center justify-between">
        <IconButton
          size="small"
          icon={forwardIcon}
          iconClassName="rotate-180"
          iconColor={arrowColor(canPrev)}
          aria-label="이전 달"
          disabled={!canPrev}
          onClick={() => move(-1)}
          className="-m-3"
        />
        <p
          aria-live="polite"
          className="typography-label-l-medium m-0 text-fg-neutral-secondary"
        >
          {view.year}년 {view.month + 1}월
        </p>
        <IconButton
          size="small"
          icon={forwardIcon}
          iconColor={arrowColor(canNext)}
          aria-label="다음 달"
          disabled={!canNext}
          onClick={() => move(1)}
          className="-m-3"
        />
      </div>

      <div className="grid grid-cols-7 justify-items-center">
        {weekdays.map((weekday) => (
          <span
            key={weekday}
            className="typography-caption-r-medium flex h-5 w-[30px] items-center justify-center text-fg-neutral-subtle"
          >
            {weekday}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 justify-items-center gap-y-medium">
        {cells.map((day, index) => {
          if (day === null) {
            return (
              <span
                key={`blank-${index}`}
                aria-hidden="true"
                className="size-8"
              />
            );
          }

          const date = toDateString(view.year, view.month, day);
          const selected = value.includes(date);
          return (
            <button
              key={date}
              type="button"
              // 고른 날짜는 범위를 벗어나도(자정이 지나 지난 날이 된 경우) 풀 수 있게 둡니다.
              disabled={
                !selected &&
                (date < min || date > max || value.length >= maxCount)
              }
              aria-pressed={selected}
              aria-label={`${view.month + 1}월 ${day}일`}
              onClick={() => toggle(date)}
              className={`typography-label-l-medium grid size-8 cursor-pointer appearance-none place-items-center rounded-pill border-0 p-0 disabled:cursor-default ${selected ? "bg-secondary-default text-fg-neutral-inverse" : "bg-transparent text-fg-neutral-secondary disabled:text-fg-neutral-subtle"}`}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}
