import type { MatchCard } from "@/apis/matches.types";
import { FORMAT_LABELS } from "./options";

// 매치 열기 완료 화면(HOME-04-03)의 요약 상자 글자입니다. 시각은 서울 시간으로 보여 줍니다.

const SEOUL_OFFSET_MS = 9 * 3_600_000;
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function seoulParts(iso: string) {
  const date = new Date(Date.parse(iso) + SEOUL_OFFSET_MS);
  return {
    dayNumber: Math.floor(date.getTime() / 86_400_000),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    weekday: WEEKDAYS[date.getUTCDay()],
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
  };
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

/** "12.23(토)" */
export function formatSummaryDate(startsAt: string) {
  const { month, day, weekday } = seoulParts(startsAt);
  return `${month}.${day}(${weekday})`;
}

/** "14:00 - 19:00". 다음 날 0시에 끝나면 "24:00" */
export function formatSummaryTime(startsAt: string, endsAt: string) {
  const start = seoulParts(startsAt);
  const end = seoulParts(endsAt);
  const endHour =
    end.dayNumber > start.dayNumber && end.hour === 0 && end.minute === 0
      ? 24
      : end.hour;
  return `${pad(start.hour)}:${pad(start.minute)} - ${pad(endHour)}:${pad(end.minute)}`;
}

/** "단식", 랭킹 매치면 "단식, 랭킹 매치" */
export function formatSummaryType(
  match: Pick<MatchCard, "format" | "matchType">,
) {
  const format = FORMAT_LABELS[match.format];
  return match.matchType === "RANKING" ? `${format}, 랭킹 매치` : format;
}
