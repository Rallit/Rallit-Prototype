import type { TimeSlot } from "@/apis/players.types";

// 홈 필터와 배너에서 쓰는 서울 시각 계산입니다. 기기 시간대와 상관없이 서울 시간으로 봅니다.

const seoulFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  weekday: "short",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});

export type SeoulTime = {
  year: number;
  month: number;
  day: number;
  weekday: string;
  hour: number;
  minute: number;
};

export function seoulTime(iso: string): SeoulTime {
  const parts = Object.fromEntries(
    seoulFormat
      .formatToParts(new Date(iso))
      .map((part) => [part.type, part.value]),
  );
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    weekday: parts.weekday,
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
  };
}

/** 14 -> "14:00" */
export function hourLabel(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`;
}

/** "16:00-19:00" */
export function hourRangeLabel(startHour: number, endHour: number) {
  return `${hourLabel(startHour)}-${hourLabel(endHour)}`;
}

/** "14:00", 분이 있으면 "14:30" */
export function clockLabel(iso: string) {
  const { hour, minute } = seoulTime(iso);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** 서울 시각을 시 단위 숫자로. 14:30 -> 14.5. 시작한 날 다음 날로 넘어가면 24를 더합니다. */
export function seoulHours(iso: string, sameDayAs?: string) {
  const time = seoulTime(iso);
  let hours = time.hour + time.minute / 60;
  if (sameDayAs) {
    const start = seoulTime(sameDayAs);
    if (time.day !== start.day || time.month !== start.month) hours += 24;
  }
  return hours;
}

/** 매치 시작 시각이 프로필 선호 시간대 중 어디에 드는지. 토·일은 주말, 12시 전은 오전입니다. */
export function matchTimeSlot(startsAt: string): TimeSlot {
  const { weekday, hour } = seoulTime(startsAt);
  const weekend = weekday === "토" || weekday === "일";
  const morning = hour < 12;
  if (weekend) return morning ? "WEEKEND_MORNING" : "WEEKEND_AFTERNOON";
  return morning ? "WEEKDAY_MORNING" : "WEEKDAY_AFTERNOON";
}

/** "2026-12-23" 형식의 서울 날짜 */
function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** 일시 시트 달력에서 고를 수 있는 날짜: 오늘부터 days일 동안 */
export function calendarRange(days: number, now = new Date()) {
  const today = seoulTime(now.toISOString());
  const last = seoulTime(
    new Date(now.getTime() + (days - 1) * 86_400_000).toISOString(),
  );
  return {
    min: dateKey(today.year, today.month, today.day),
    max: dateKey(last.year, last.month, last.day),
  };
}
