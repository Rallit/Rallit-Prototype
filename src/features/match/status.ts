import type {
  MatchCard,
  MatchState,
  MyMatch,
  ParticipantSource,
  ParticipantStatus,
} from "@/apis/matches.types";
import type { ResultTask } from "@/apis/matchResults.types";
import { seoulDateKey } from "@/features/player/format";
import { resultInputPath } from "./paths";

// 매치 현황, 참여 대기, 신청 현황 화면에서 내 참가 기록을 나누고 이름을 붙이는 함수입니다.
// 결제가 없어 호스트가 수락하면 바로 참가 확정입니다. 입금 대기(PAYMENT_PENDING)는 옛 행에만 남아 있고
// DB가 부를 때마다 참가 확정으로 정리합니다.

export const participantStatusLabels: Record<ParticipantStatus, string> = {
  PENDING: "수락 대기",
  PAYMENT_PENDING: "참가 확정",
  CONFIRMED: "참가 확정",
  REJECTED: "거절",
  CANCELED: "취소",
  EXPIRED: "만료",
};

export const matchStateLabels: Record<MatchState, string> = {
  RECRUITING: "모집중",
  CONFIRMED: "매치 확정",
  CLOSED: "모집 마감",
  FINISHED: "종료",
  CANCELED: "취소",
};

/** 인원 표시 "2/4" (확정 인원/정원) */
export function headcountLabel(match: MatchCard) {
  return `${match.confirmedCount}/${match.capacity}`;
}

/** 매치 정보 카드 앞에 붙이는 배지. 예: "모집중 1/2" */
export function matchBadgeLabel(match: MatchCard) {
  return `${matchStateLabels[match.matchState]} ${headcountLabel(match)}`;
}

/** 호스트가 신청에 답할 시간 */
export const RESPONSE_HOURS = 24;

/** 신청에 답할 기한: 신청 뒤 24시간, 늦어도 경기 시작 */
export function responseDeadline(match: MyMatch) {
  return new Date(
    Math.min(
      new Date(match.statusChangedAt).getTime() +
        RESPONSE_HOURS * 60 * 60 * 1000,
      new Date(match.startsAt).getTime(),
    ),
  ).toISOString();
}

/** 남은 시간 "22:36 남음" (시:분) */
export function formatRemaining(iso: string, now = Date.now()) {
  const minutes = Math.max(
    0,
    Math.floor((new Date(iso).getTime() - now) / 60_000),
  );
  const hours = Math.floor(minutes / 60);
  return `${String(hours).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")} 남음`;
}

const WAITING: ParticipantStatus[] = ["PENDING"];
const ENDED: ParticipantStatus[] = ["REJECTED", "EXPIRED", "CANCELED"];

function byStart(a: MyMatch, b: MyMatch) {
  return a.startsAt.localeCompare(b.startsAt);
}

/** 참여 대기(호스트의 답을 기다리는 내 신청). 답할 기한이 가까운 순 */
export function waitingMatches(matches: MyMatch[]) {
  return matches
    .filter((match) => WAITING.includes(match.myStatus) && !match.isHost)
    .filter((match) => match.matchState !== "CANCELED")
    .sort((a, b) => responseDeadline(a).localeCompare(responseDeadline(b)));
}

const ENDED_DAYS = 7;

/**
 * 호스트가 매치를 취소해서 끝난 내 참가인지.
 * 호스트가 취소하면 참가 확정 행은 그대로 남고, 답을 기다리던 신청은 취소 시각에 만료로 바뀝니다.
 * 그보다 먼저 내가 취소했거나 거절·만료된 신청은 원래 상태대로 보여 줍니다.
 */
export function isHostCanceledFor(match: MyMatch) {
  if (match.matchState !== "CANCELED") return false;
  if (match.myStatus === "CONFIRMED" || match.myStatus === "PAYMENT_PENDING") {
    return true;
  }
  return (
    match.myStatus === "EXPIRED" &&
    match.canceledAt !== null &&
    new Date(match.statusChangedAt).getTime() >=
      new Date(match.canceledAt).getTime()
  );
}

/** 신청이 끝난 시각. 호스트가 매치를 취소해서 끝났으면 취소한 시각입니다. */
function endedAt(match: MyMatch) {
  return isHostCanceledFor(match) && match.canceledAt
    ? match.canceledAt
    : match.statusChangedAt;
}

/**
 * 끝난 신청(거절·만료·취소, 호스트가 취소한 매치). 최근에 끝난 순, 끝난 지 7일 안의 것만.
 * 호스트가 취소한 매치는 참가 확정 행이 그대로 남아 있어 isHostCanceledFor로 고릅니다.
 */
export function endedApplications(matches: MyMatch[], now = Date.now()) {
  return matches
    .filter((match) => !match.isHost)
    .filter(
      (match) => ENDED.includes(match.myStatus) || isHostCanceledFor(match),
    )
    .filter(
      (match) =>
        now - new Date(endedAt(match)).getTime() <
        ENDED_DAYS * 24 * 60 * 60 * 1000,
    )
    .sort((a, b) => endedAt(b).localeCompare(endedAt(a)));
}

/** 끝난 신청의 상태 이름. 호스트가 매치를 취소해서 끝났으면 '취소'입니다. */
export function endedApplicationLabel(match: MyMatch) {
  if (isHostCanceledFor(match)) return "취소";
  return participantStatusLabels[match.myStatus];
}

export type MatchListFilter = "ALL" | "CONFIRMED" | "RECRUITING";

export const matchListFilterOptions: {
  value: MatchListFilter;
  label: string;
}[] = [
  { value: "ALL", label: "전체" },
  { value: "CONFIRMED", label: "매치 확정" },
  { value: "RECRUITING", label: "모집중" },
];

/**
 * 매치 목록: 내가 연 매치와 참가 확정된 앞으로의 매치(취소된 매치 제외).
 * 칩은 매치 상태로 거르고, hostOnly면 내가 연 매치만 남깁니다.
 * fromDate("2026-12-03")를 주면 캘린더에서 고른 그날부터의 매치를 보여 줍니다.
 */
export function upcomingMyMatches(
  matches: MyMatch[],
  filter: MatchListFilter,
  fromDate: string | null,
  hostOnly = false,
  now = Date.now(),
) {
  return matches
    .filter((match) => match.myStatus === "CONFIRMED")
    .filter((match) => match.matchState !== "CANCELED")
    .filter((match) => new Date(match.endsAt).getTime() > now)
    .filter((match) => filter === "ALL" || match.matchState === filter)
    .filter((match) => !hostOnly || match.isHost)
    .filter(
      (match) =>
        fromDate === null || seoulDateKey(new Date(match.startsAt)) >= fromDate,
    )
    .sort(byStart);
}

/** 날짜("2026-12-03")별로 묶습니다. 순서는 그대로 둡니다. */
export function groupByDate(matches: MyMatch[]) {
  const groups: { date: string; matches: MyMatch[] }[] = [];
  for (const match of matches) {
    const date = seoulDateKey(new Date(match.startsAt));
    const group = groups.find((item) => item.date === date);
    if (group) group.matches.push(match);
    else groups.push({ date, matches: [match] });
  }
  return groups;
}

/** 캘린더에 점을 찍을 날짜: 내 앞으로의 매치가 있는 날 */
export function matchDates(matches: MyMatch[], now = Date.now()) {
  return new Set(
    upcomingMyMatches(matches, "ALL", null, false, now).map((match) =>
      seoulDateKey(new Date(match.startsAt)),
    ),
  );
}

/** 모집 마감이 지났는데 정원이 안 찬 내가 연 매치(인원 미달). 시작 전까지만 */
export function isUnderfilled(match: MatchCard, now = Date.now()) {
  return (
    match.matchState === "RECRUITING" &&
    new Date(match.recruitClosesAt).getTime() <= now &&
    new Date(match.startsAt).getTime() > now &&
    match.confirmedCount < match.capacity
  );
}

/**
 * 신청 현황 화면이 보여 줄 상태
 * - WAITING: 수락 대기(MCH-03-01)
 * - CONFIRMED: 참가 확정(MCH-03-05)
 * - HOST_CANCELED: 호스트가 매치를 취소함(MCH-04-05)
 * - ENDED: 거절·만료·내가 취소함
 */
export type ProgressView =
  "WAITING" | "CONFIRMED" | "FINISHED" | "HOST_CANCELED" | "ENDED";

export function progressView(match: MyMatch, now = Date.now()): ProgressView {
  if (isHostCanceledFor(match)) return "HOST_CANCELED";
  if (match.matchState === "CANCELED") return "ENDED";
  if (match.myStatus === "PENDING") return "WAITING";
  if (match.myStatus === "CONFIRMED" || match.myStatus === "PAYMENT_PENDING") {
    // 경기가 끝났으면 도착 안내 대신 결과 기록으로 안내합니다.
    return new Date(match.endsAt).getTime() <= now ? "FINISHED" : "CONFIRMED";
  }
  return "ENDED";
}

/** 끝난 신청(거절·만료·내가 취소)의 신청 현황 제목과 안내 */
export function endedProgressCopy(match: MyMatch) {
  if (match.matchState === "CANCELED") {
    return {
      title: endedTitle(match),
      description: "취소된 매치라 다시 신청할 수 없어요",
    };
  }
  if (match.myStatus === "REJECTED") {
    return {
      title: "호스트가 신청을 거절했어요",
      description: "다른 매치를 찾아 신청해 보세요",
    };
  }
  if (match.myStatus === "EXPIRED") {
    return {
      title: "답변이 없어 신청이 만료됐어요",
      description: "모집 중이라면 다시 신청할 수 있어요",
    };
  }
  return {
    title: "신청을 취소했어요",
    description: "모집 중이라면 다시 신청할 수 있어요",
  };
}

function endedTitle(match: MyMatch) {
  if (match.myStatus === "REJECTED") return "호스트가 신청을 거절했어요";
  if (match.myStatus === "EXPIRED") return "답변이 없어 신청이 만료됐어요";
  return "신청을 취소했어요";
}

/** 호스트가 매치를 취소했을 때의 안내. 참가 확정이었으면 마이의 지난 매치에 남습니다. */
export function hostCanceledDescription(match: MyMatch) {
  return match.myStatus === "CONFIRMED" || match.myStatus === "PAYMENT_PENDING"
    ? "취소된 매치는 마이페이지에서 확인할 수 있어요."
    : "다른 매치를 찾아 신청해 보세요.";
}

/** 참가 확정을 취소할 수 있는지(경기 시작 전) */
export function canCancelParticipation(match: MyMatch, now = Date.now()) {
  if (match.isHost || match.matchState === "CANCELED") return false;
  if (match.myStatus === "PENDING") return true;
  return (
    match.myStatus === "CONFIRMED" && new Date(match.startsAt).getTime() > now
  );
}

/**
 * 신청 취소 다이얼로그 문구.
 * 참여 대기 목록(MCH-01-02)은 "해당 매치 신청을…", 신청 현황(MCH-04-01)은 "매치 신청을…",
 * 제안을 수락해 들어온 매치(MCH-04-01b)는 제안 수락 취소 문구입니다.
 * 안내 문구는 Figma처럼 첫 문장 뒤에서 줄이 바뀌도록 둘째 문장의 첫 두 낱말을 줄을 바꾸지 않는 공백(\u00a0)으로 묶었습니다.
 */
export function cancelApplicationCopy(
  source: ParticipantSource,
  from: "waiting" | "progress",
) {
  if (source === "PROPOSAL") {
    return {
      title: "제안 수락을 취소하시겠어요?",
      description:
        "수락 전 상태로 돌아갈 수 없어요. 직접\u00a0검색해서 다시 신청할 수 있어요.",
      done: "제안 수락을 취소했어요",
    };
  }
  return {
    title:
      from === "waiting"
        ? "해당 매치 신청을 취소하시겠어요?"
        : "매치 신청을 취소하시겠어요?",
    description:
      "호스트에게 보낸 신청이 삭제돼요. 모집기간\u00a0내에 다시 신청할 수 있어요.",
    done: "매치 신청을 취소했어요",
  };
}

/** 신청 현황의 [신청 취소] 버튼 이름. 제안을 수락해 들어온 매치는 '참가 취소' */
export function cancelApplicationLabel(source: ParticipantSource) {
  return source === "PROPOSAL" ? "참가 취소" : "신청 취소";
}

// --- 서울 시간 표시 ------------------------------------------------------

const clockFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "numeric",
  day: "numeric",
  weekday: "short",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});

function seoulClock(iso: string) {
  const parts = Object.fromEntries(
    clockFormat
      .formatToParts(new Date(iso))
      .map((part) => [part.type, part.value]),
  );
  return {
    month: Number(parts.month),
    day: Number(parts.day),
    weekday: parts.weekday,
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
  };
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

/** "14:00" */
export function formatClock(iso: string) {
  const { hour, minute } = seoulClock(iso);
  return `${pad(hour)}:${pad(minute)}`;
}

/** "11.20 (수) 19:00" (참여 대기 요약) */
export function formatDateTimeClock(iso: string) {
  const { month, day, weekday } = seoulClock(iso);
  return `${month}.${day} (${weekday}) ${formatClock(iso)}`;
}

/** "12.23(토)" (매치 정보 상자) */
export function formatShortDate(iso: string) {
  const { month, day, weekday } = seoulClock(iso);
  return `${month}.${day}(${weekday})`;
}

/** "14:00 - 19:00" */
export function formatClockRange(startsAt: string, endsAt: string) {
  return `${formatClock(startsAt)} - ${formatClock(endsAt)}`;
}

/** "11월 24일" (매치 목록의 날짜 제목) */
export function formatMonthDayTitle(iso: string) {
  const { month, day } = seoulClock(iso);
  return `${month}월 ${day}일`;
}

/** "8월 26일 14:36" (신청 단계의 시각) */
export function formatStepTime(iso: string) {
  const { month, day } = seoulClock(iso);
  return `${month}월 ${day}일 ${formatClock(iso)}`;
}

/** "27일 오후 2시 매치 확정!", 분이 있으면 "오후 2시 30분" */
export function confirmedTitle(startsAt: string) {
  const { day, hour, minute } = seoulClock(startsAt);
  const half = hour < 12 ? "오전" : "오후";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const time = minute === 0 ? `${hour12}시` : `${hour12}시 ${minute}분`;
  return `${day}일 ${half} ${time} 매치 확정!`;
}

/** 카카오맵에서 코트를 여는 주소. 좌표가 있으면 그 자리에, 없으면 이름으로 찾습니다. */
export function courtMapUrl(match: MatchCard) {
  const name = encodeURIComponent(match.courtName);
  if (match.courtLatitude !== null && match.courtLongitude !== null) {
    return `https://map.kakao.com/link/map/${name},${match.courtLatitude},${match.courtLongitude}`;
  }
  return `https://map.kakao.com/link/search/${name}`;
}

// --- 결과 카드 ------------------------------------------------------------

export const resultTaskCopy: Record<
  ResultTask["task"],
  { title: string; action: string; deadline: string }
> = {
  INPUT: { title: "결과 기록 필요", action: "결과 기록하기", deadline: "기록" },
  CONFIRM: { title: "결과 확인 요청", action: "결과 확인", deadline: "확인" },
  CORRECTION: {
    title: "결과 수정 요청",
    action: "응답하기",
    deadline: "응답",
  },
};

/** 결과 할 일은 모두 결과 기록 화면(MCH-05)에서 처리합니다. */
export function resultTaskPath(task: ResultTask) {
  return resultInputPath(task.matchId);
}
