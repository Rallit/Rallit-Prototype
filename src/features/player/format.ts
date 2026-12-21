import type { MatchFormat, MatchType } from "@/apis/matches.types";
import type { ReviewTag, TimeSlot } from "@/apis/players.types";
import type { ProposalStatus } from "@/apis/proposals.types";

// 플레이어 탭 화면에 보여 줄 글자를 만드는 함수입니다.
// 날짜와 시각은 사용자의 기기 시간대와 상관없이 서울 시간으로 보여 줍니다.

const SEOUL = "Asia/Seoul";

const dateTimeFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: SEOUL,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  weekday: "short",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});

type SeoulParts = {
  year: number;
  month: number;
  day: number;
  weekday: string;
  hour: number;
  minute: number;
};

function seoulParts(date: Date): SeoulParts {
  const parts = Object.fromEntries(
    dateTimeFormat.formatToParts(date).map((part) => [part.type, part.value]),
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

/** "2026-11-30T01:00:00Z" -> "11.30 (월) 10시", 분이 있으면 "10시 30분" */
export function formatMatchDateTime(iso: string) {
  const { month, day, weekday, hour, minute } = seoulParts(new Date(iso));
  const time = minute === 0 ? `${hour}시` : `${hour}시 ${minute}분`;
  return `${month}.${day} (${weekday}) ${time}`;
}

/** "11.20" */
export function formatMonthDay(iso: string) {
  const { month, day } = seoulParts(new Date(iso));
  return `${month}.${day}`;
}

/** 서울 날짜 기준으로 며칠 남았는지. 오늘이면 "D-day" */
export function formatDday(iso: string, now = new Date()) {
  const target = seoulParts(new Date(iso));
  const today = seoulParts(now);
  const days = Math.round(
    (Date.UTC(target.year, target.month - 1, target.day) -
      Date.UTC(today.year, today.month - 1, today.day)) /
      (24 * 60 * 60 * 1000),
  );
  return days <= 0 ? "D-day" : `D-${days}`;
}

/** 지난달 이름. 예: 11월에 보면 "10월" */
export function previousMonthLabel(now = new Date()) {
  const { month } = seoulParts(now);
  return `${month === 1 ? 12 : month - 1}월`;
}

/** 10000 -> "10,000원" */
export function formatWon(amount: number) {
  return `${amount.toLocaleString("ko-KR")}원`;
}

/** 테니스 시작 연월("2024-03")로 구력을 보여 줍니다. 1년이 안 되면 "1년 미만" */
export function formatCareer(tennisStartedOn: string | null, now = new Date()) {
  if (!tennisStartedOn) return "-";
  const [year, month] = tennisStartedOn.split("-").map(Number);
  const today = seoulParts(now);
  const months = (today.year - year) * 12 + (today.month - month);
  const years = Math.floor(months / 12);
  return years < 1 ? "1년 미만" : `${years}년`;
}

export function formatNtrp(ntrp: string | null) {
  return ntrp ?? "-";
}

/** "마포구" -> "마포". 두 글자 구 이름(중구)은 그대로 둡니다. */
export function shortDistrict(district: string) {
  return district.length > 2 && district.endsWith("구")
    ? district.slice(0, -1)
    : district;
}

/** 첫 값과 나머지 개수. 예: ["마포", "서대문"] -> "마포 외 1" */
export function firstWithRest(values: string[]) {
  if (values.length === 0) return "-";
  return values.length === 1
    ? values[0]
    : `${values[0]} 외 ${values.length - 1}`;
}

/** 세트 스코어. 1세트면 "6 : 4", 여러 세트면 "6:4, 6:3" */
export function formatScore(myGames: number[], opponentGames: number[]) {
  if (myGames.length === 1) return `${myGames[0]} : ${opponentGames[0]}`;
  return myGames
    .map((games, index) => `${games}:${opponentGames[index]}`)
    .join(", ");
}

export const matchFormatLabels: Record<MatchFormat, string> = {
  SINGLES: "단식",
  RALLY: "랠리",
  DOUBLES: "복식",
  MIXED_DOUBLES: "혼합복식",
};

export const matchTypeLabels: Record<MatchType, string> = {
  GENERAL: "일반 매치",
  RANKING: "랭킹 매치",
  RALLY: "랠리 매치",
};

export const timeSlotLabels: Record<TimeSlot, string> = {
  WEEKDAY_MORNING: "평일 오전",
  WEEKDAY_AFTERNOON: "평일 오후",
  WEEKEND_MORNING: "주말 오전",
  WEEKEND_AFTERNOON: "주말 오후",
};

export const reviewTagLabels: Record<ReviewTag, string> = {
  PUNCTUAL: "시간 약속을 잘 지켜요",
  LONG_RALLY: "랠리를 길게 해줘요",
  GOOD_MANNERS: "매너가 좋아요",
  SIMILAR_LEVEL: "실력이 비슷해요",
  KIND_TEACHER: "친절하게 알려줘요",
  FUN_TO_PLAY: "같이 치면 재밌어요",
};

export const proposalStatusLabels: Record<ProposalStatus, string> = {
  PENDING: "응답 대기",
  ACCEPTED: "수락됨",
  REJECTED: "거절됨",
  EXPIRED: "기한 만료",
  CANCELED: "취소됨",
};

export function errorMessage(error: unknown) {
  if (error && typeof error === "object" && "message" in error) {
    return String(error.message);
  }
  return String(error);
}

/** "11.27(목) 18:00" (기한 문구용) */
export function formatDeadline(iso: string) {
  const { month, day, weekday, hour, minute } = seoulParts(new Date(iso));
  return `${month}.${day}(${weekday}) ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** NTRP 범위. 같으면 "NTRP 3.0", 최대가 없으면 "NTRP 2.5 이상" */
export function formatNtrpRange(min: number | null, max: number | null) {
  if (min === null) {
    return max === null ? "NTRP 무관" : `NTRP ${max.toFixed(1)} 이하`;
  }
  if (max === null) return `NTRP ${min.toFixed(1)} 이상`;
  if (min === max) return `NTRP ${min.toFixed(1)}`;
  return `NTRP ${min.toFixed(1)}~${max.toFixed(1)}`;
}

/** 서울 날짜 "2026-11-30" */
export function seoulDateKey(date: Date) {
  const { year, month, day } = seoulParts(date);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export type SeoulDay = {
  /** "2026-11-30" */
  id: string;
  year: number;
  month: number;
  day: number;
  weekday: string;
  today: boolean;
};

/** 오늘부터 count일 동안의 서울 날짜 */
export function upcomingSeoulDays(count: number, now = new Date()): SeoulDay[] {
  return Array.from({ length: count }, (_, index) => {
    const parts = seoulParts(new Date(now.getTime() + index * 86_400_000));
    return {
      id: `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`,
      year: parts.year,
      month: parts.month,
      day: parts.day,
      weekday: parts.weekday,
      today: index === 0,
    };
  });
}

/** 기한이 지났는지 */
export function isPast(iso: string, now = Date.now()) {
  return new Date(iso).getTime() <= now;
}

/** "11시-13시", 분이 있으면 "10시 30분-12시" */
export function formatTimeRange(startsAt: string, endsAt: string) {
  const label = (iso: string) => {
    const { hour, minute } = seoulParts(new Date(iso));
    return minute === 0 ? `${hour}시` : `${hour}시 ${minute}분`;
  };
  return `${label(startsAt)}-${label(endsAt)}`;
}

/** "12.3 (목)" */
export function formatDateLabel(iso: string) {
  const { month, day, weekday } = seoulParts(new Date(iso));
  return `${month}.${day} (${weekday})`;
}

/** 서울 날짜의 연·월·일·요일 (기간 계산용) */
export function seoulDate(date: Date) {
  const { year, month, day, weekday } = seoulParts(date);
  return { year, month, day, weekday };
}
