import type { GameOutcome } from "@/apis/matchResults.types";

// 결과 기록 화면의 날짜, 시간, 남은 시간, 결과 문구입니다. 시각은 모두 서울 기준입니다.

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

/** "12.26(화) 19:00" */
export function formatGameDateTime(iso: string) {
  return `${formatGameDate(iso)} ${seoulParts(iso).time}`;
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

export const outcomeLabels: Record<GameOutcome, string> = {
  WIN: "승리",
  DRAW: "무승부",
  LOSS: "패배",
  PARTICIPATION: "참가",
  RETIRE_WIN: "기권승",
  RETIRE_LOSS: "기권",
  NO_SHOW: "노쇼",
};

/** "+4P", "-3P" */
export function formatPoints(points: number) {
  return points > 0 ? `+${points}P` : `${points}P`;
}

/** "승리로", "기권으로": 받침이 있으면(ㄹ 받침 제외) "으로"를 붙입니다. */
function withEuro(word: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const final = code >= 0 && code <= 11171 ? code % 28 : 0;
  return final === 0 || final === 8 ? `${word}로` : `${word}으로`;
}

/** "승리로 랭킹 포인트 4P를 받았어요" (확정 뒤 내 결과) */
export function myPointsCopy(outcome: GameOutcome, points: number) {
  const reason = withEuro(outcomeLabels[outcome]);
  if (points < 0) {
    return `${reason} 랭킹 포인트 ${Math.abs(points)}P가 빠졌어요`;
  }
  return `${reason} 랭킹 포인트 ${points}P를 받았어요`;
}
