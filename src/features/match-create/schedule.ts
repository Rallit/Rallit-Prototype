// 매치 열기의 날짜와 이용 시간 계산입니다.
// 날짜는 서울 날짜 "2026-10-17", 시간은 정각의 시(0~24)로 다룹니다. 24시는 다음 날 0시입니다.
// 한국은 서머타임이 없어서 서울 시간은 늘 UTC+9입니다.

const HOUR_MS = 3_600_000;
const SEOUL_OFFSET_MS = 9 * HOUR_MS;

/** 예약 일자는 오늘부터 2주(14일) 안에서 고릅니다. */
export const BOOKING_DAYS = 14;

export const DATE_PASSED_MESSAGE =
  "해당 날짜에 매치를 열 수 있는 시간이 지났어요.";
export const TIME_PASSED_MESSAGE =
  "선택한 시간이 지났어요. 다른 시간을 선택해주세요.";

/** 서울 날짜 "2026-12-21" */
export function seoulDateKey(now: Date = new Date()) {
  return new Date(now.getTime() + SEOUL_OFFSET_MS).toISOString().slice(0, 10);
}

/** 서울 날짜에 days일을 더한 날짜 */
export function addDays(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** 서울 날짜와 시(0~24)를 ISO 시각으로 바꿉니다. */
export function seoulDateTimeIso(dateKey: string, hour: number) {
  const midnight = Date.parse(`${dateKey}T00:00:00Z`) - SEOUL_OFFSET_MS;
  return new Date(midnight + hour * HOUR_MS).toISOString();
}

/** 예약 일자 달력에서 고를 수 있는 첫날과 마지막 날 */
export function bookingDateRange(now: Date = new Date()) {
  const min = seoulDateKey(now);
  return { min, max: addDays(min, BOOKING_DAYS - 1) };
}

/** "2026-10-17" -> "2026.10.17" */
export function formatDotDate(dateKey: string) {
  return dateKey.replaceAll("-", ".");
}

export function startHourLabel(hour: number) {
  return `${hour}시부터`;
}

export function endHourLabel(hour: number) {
  return `${hour}시까지`;
}

/** 이 날짜에 아직 시작할 수 있는 가장 이른 정각. 남은 시각이 없으면 null */
export function earliestStartHour(dateKey: string, now: Date = new Date()) {
  for (let hour = 0; hour <= 23; hour += 1) {
    if (Date.parse(seoulDateTimeIso(dateKey, hour)) > now.getTime()) {
      return hour;
    }
  }
  return null;
}

export type ScheduleErrors = { date?: string; start?: string };

/**
 * [다음]을 누를 때 검사합니다.
 * 고른 날짜에 남은 시각이 없으면 날짜 오류, 시작 시각이 지났으면 시간 오류입니다.
 */
export function checkSchedule(
  dateKey: string,
  startHour: number,
  now: Date = new Date(),
): ScheduleErrors {
  if (dateKey < seoulDateKey(now) || earliestStartHour(dateKey, now) === null) {
    return { date: DATE_PASSED_MESSAGE };
  }
  if (Date.parse(seoulDateTimeIso(dateKey, startHour)) <= now.getTime()) {
    return { start: TIME_PASSED_MESSAGE };
  }
  return {};
}

/** "몇 시부터" 휠의 범위. 끝 시각을 골랐으면 그보다 이른 시각만 보여 줍니다. */
export function startHourRange(endHour: number | null) {
  return { first: 0, last: endHour === null ? 23 : endHour - 1 };
}

/** "몇 시까지" 휠의 범위. 시작 시각을 골랐으면 그보다 늦은 시각만 보여 줍니다. */
export function endHourRange(startHour: number | null) {
  return { first: startHour === null ? 1 : startHour + 1, last: 24 };
}

function clamp(value: number, first: number, last: number) {
  return Math.min(last, Math.max(first, value));
}

/** "몇 시부터" 휠을 처음 열 때 가리킬 시각. 오늘이면 지금 이후의 시각부터 고르기 쉽게 합니다. */
export function defaultStartHour(
  dateKey: string | null,
  endHour: number | null,
  now: Date = new Date(),
) {
  const { first, last } = startHourRange(endHour);
  const earliest =
    dateKey === seoulDateKey(now) ? earliestStartHour(dateKey, now) : null;
  return clamp(Math.max(19, earliest ?? 0), first, last);
}

/** "몇 시까지" 휠을 처음 열 때 가리킬 시각(시작 2시간 뒤) */
export function defaultEndHour(startHour: number | null) {
  const { first, last } = endHourRange(startHour);
  return clamp((startHour ?? 19) + 2, first, last);
}
