import type { MatchApplicant } from "@/apis/matchManage.types";
import type { MatchCard } from "@/apis/matches.types";
import type { Gender } from "@/apis/onboarding.types";
import {
  formatClock,
  formatClockRange,
  formatShortDate,
} from "@/features/match/status";
import {
  formatCareer,
  formatNtrp,
  matchFormatLabels,
} from "@/features/player/format";

// 내가 연 매치(MCH-02) 화면에 보여 줄 글자입니다.

export const genderLabels: Record<Gender, string> = {
  MALE: "남성",
  FEMALE: "여성",
};

/** "장충 테니스장 3번 코트" */
export function courtTitle(match: MatchCard) {
  return match.courtNote
    ? `${match.courtName} ${match.courtNote}`
    : match.courtName;
}

/** "11.14(토) 14:00 - 16:00, 단식" */
export function matchScheduleLabel(match: MatchCard) {
  return `${formatShortDate(match.startsAt)} ${formatClockRange(match.startsAt, match.endsAt)}, ${matchFormatLabels[match.format]}`;
}

/** "11.13 18:00 취소한 매치예요" */
export function canceledAtLabel(canceledAt: string) {
  const date = formatShortDate(canceledAt).replace(/\(.+\)$/, "");
  return `${date} ${formatClock(canceledAt)} 취소한 매치예요`;
}

/** 참가자 목록의 설명 "NTRP 3.0, 2년" */
export function applicantDescription(applicant: MatchApplicant) {
  return `NTRP ${formatNtrp(applicant.ntrp)}, ${formatCareer(applicant.tennisStartedOn)}`;
}

/** 새 신청 카드의 구력·NTRP */
export function applicantDetails(applicant: MatchApplicant) {
  return [
    { label: "구력", value: formatCareer(applicant.tennisStartedOn) },
    { label: "NTRP", value: formatNtrp(applicant.ntrp) },
  ];
}
