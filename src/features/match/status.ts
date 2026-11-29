import type {
  MatchState,
  MyMatch,
  ParticipantStatus,
} from "@/apis/matches.types";
import type { ResultTask } from "@/apis/matchResults.types";
import { seoulDateKey } from "@/features/player/format";
import {
  resultConfirmPath,
  resultCorrectionPath,
  resultInputPath,
} from "./paths";

// 매치 현황과 참여 대기 화면에서 내 참가 기록을 나누고 이름을 붙이는 함수입니다.
// 내 신청 상태(참여 대기)와 매치 상태(모집중, 매치 확정)를 따로 봅니다.

export const participantStatusLabels: Record<ParticipantStatus, string> = {
  PENDING: "수락 대기",
  PAYMENT_PENDING: "입금 대기",
  CONFIRMED: "확정",
  REJECTED: "거절됨",
  CANCELED: "취소함",
  EXPIRED: "만료",
};

export const matchStateLabels: Record<MatchState, string> = {
  RECRUITING: "모집중",
  CONFIRMED: "매치 확정",
  CLOSED: "모집 마감",
  FINISHED: "종료",
  CANCELED: "취소",
};

const WAITING: ParticipantStatus[] = ["PAYMENT_PENDING", "PENDING"];
const ACTIVE: ParticipantStatus[] = ["PENDING", "PAYMENT_PENDING", "CONFIRMED"];
const ENDED: ParticipantStatus[] = ["REJECTED", "EXPIRED", "CANCELED"];

function byStart(a: MyMatch, b: MyMatch) {
  return a.startsAt.localeCompare(b.startsAt);
}

/** 참여 대기: 입금 대기를 먼저, 그다음 수락 대기. 각각 경기 시작 순 */
export function waitingMatches(matches: MyMatch[]) {
  return matches
    .filter((match) => WAITING.includes(match.myStatus))
    .sort(
      (a, b) =>
        WAITING.indexOf(a.myStatus) - WAITING.indexOf(b.myStatus) ||
        byStart(a, b),
    );
}

export function paymentPendingMatches(matches: MyMatch[]) {
  return matches
    .filter((match) => match.myStatus === "PAYMENT_PENDING")
    .sort(byStart);
}

export function pendingApplications(matches: MyMatch[]) {
  return matches.filter((match) => match.myStatus === "PENDING").sort(byStart);
}

/** 끝난 신청(거절됨·만료·취소함). 최근에 끝난 순. DB가 7일 안의 것만 돌려줍니다. */
export function endedApplications(matches: MyMatch[]) {
  return matches
    .filter((match) => ENDED.includes(match.myStatus))
    .sort((a, b) => b.statusChangedAt.localeCompare(a.statusChangedAt));
}

export type MatchListFilter = "ALL" | "RECRUITING" | "CONFIRMED";

export const matchListFilterOptions: {
  value: MatchListFilter;
  label: string;
}[] = [
  { value: "ALL", label: "전체" },
  { value: "RECRUITING", label: "모집중" },
  { value: "CONFIRMED", label: "매치 확정" },
];

/**
 * 매치 목록: 내가 들어간(호스트·확정·입금 대기·수락 대기) 앞으로의 매치.
 * 칩은 매치 상태로 거르고, date를 주면 그날 매치만 남깁니다.
 */
export function upcomingMyMatches(
  matches: MyMatch[],
  filter: MatchListFilter,
  date: string | null,
  now = Date.now(),
) {
  return matches
    .filter((match) => ACTIVE.includes(match.myStatus))
    .filter((match) => new Date(match.endsAt).getTime() > now)
    .filter((match) => filter === "ALL" || match.matchState === filter)
    .filter(
      (match) =>
        date === null || seoulDateKey(new Date(match.startsAt)) === date,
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
    upcomingMyMatches(matches, "ALL", null, now).map((match) =>
      seoulDateKey(new Date(match.startsAt)),
    ),
  );
}

export const resultTaskCopy: Record<
  ResultTask["task"],
  { title: string; action: string; deadline: string }
> = {
  INPUT: { title: "결과 입력 필요", action: "결과 입력", deadline: "입력" },
  CONFIRM: { title: "결과 확인 요청", action: "결과 확인", deadline: "확인" },
  CORRECTION: {
    title: "결과 수정 요청",
    action: "응답하기",
    deadline: "응답",
  },
};

export function resultTaskPath(task: ResultTask) {
  if (task.task === "CONFIRM") return resultConfirmPath(task.matchId);
  if (task.task === "CORRECTION") return resultCorrectionPath(task.matchId);
  return resultInputPath(task.matchId);
}
