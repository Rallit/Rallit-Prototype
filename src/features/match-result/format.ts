// 결과 기록 화면의 날짜, 시간, 남은 시간, 포인트 문구입니다. 시각은 모두 서울 기준입니다.

const seoulFormatter = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "numeric",
  day: "numeric",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function seoulParts(iso: string) {
  const parts = seoulFormatter.formatToParts(new Date(iso));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return {
    month: part("month"),
    day: part("day"),
    weekday: part("weekday"),
    time: `${part("hour").padStart(2, "0")}:${part("minute").padStart(2, "0")}`,
  };
}

/** "12.23(토)" */
export function formatGameDate(iso: string) {
  const { month, day, weekday } = seoulParts(iso);
  return `${month}.${day}(${weekday})`;
}

/** "14:00 - 19:00" */
export function formatGameTimeRange(startsAt: string, endsAt: string) {
  return `${seoulParts(startsAt).time} - ${seoulParts(endsAt).time}`;
}

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

/** "52시간 36분 후 확정돼요", 1시간이 안 남으면 "36분 후 확정돼요" */
export function confirmCountdown(deadline: string, now: number) {
  const left = new Date(deadline).getTime() - now;
  if (left < MINUTE) return "곧 확정돼요";
  const hours = Math.floor(left / HOUR);
  const minutes = Math.floor((left % HOUR) / MINUTE);
  if (hours === 0) return `${minutes}분 후 확정돼요`;
  return `${hours}시간 ${minutes}분 후 확정돼요`;
}

/** "+4P", "-3P" */
export function formatPoints(points: number) {
  return points > 0 ? `+${points}P` : `${points}P`;
}

/** 확정된 결과의 '문의하기'. 문의 창구가 정해지지 않아 매치 현황의 고객센터 문의와 같은 안내를 띄웁니다. */
export const RESULT_CONTACT_MESSAGE =
  "고객센터 문의는 베타 안내 채널로 보내주세요";
