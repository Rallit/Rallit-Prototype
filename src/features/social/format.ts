import type { AgeGroup, Gender, Ntrp } from "@/apis/onboarding.types";
import type {
  MatchProposal,
  ProposalDirection,
  ProposalStatus,
} from "@/apis/proposals.types";
import {
  formatCareer,
  formatMatchDateTime,
  formatNtrp,
  formatNtrpRange,
  matchFormatLabels,
} from "@/features/player/format";

// 플레이어 소셜(받은 제안, 보낸 제안, 제안 상세) 화면에 보여 줄 글자를 만드는 함수입니다.

export const genderLabels: Record<Gender, string> = {
  MALE: "남성",
  FEMALE: "여성",
};

export const ageGroupLabels: Record<AgeGroup, string> = {
  TEENS: "10대",
  TWENTIES: "20대",
  THIRTIES: "30대",
  FORTIES: "40대",
  FIFTIES: "50대",
  SIXTIES_OR_OLDER: "60대 이상",
};

function time(iso: string) {
  return new Date(iso).getTime();
}

/** "3년, NTRP 2.0" */
export function careerNtrpLabel(
  tennisStartedOn: string | null,
  ntrp: Ntrp | null,
) {
  return `${formatCareer(tennisStartedOn)}, NTRP ${formatNtrp(ntrp)}`;
}

/** "여성, 20대". 둘 다 없으면 null */
export function genderAgeLabel(
  gender: Gender | null,
  ageGroup: AgeGroup | null,
) {
  const parts = [
    gender ? genderLabels[gender] : null,
    ageGroup ? ageGroupLabels[ageGroup] : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(", ") : null;
}

/** "12.23 (토) 오후 2시", 분이 있으면 "오전 10시 30분" (받은 제안 카드) */
export function amPmDateTime(iso: string) {
  const base = formatMatchDateTime(iso);
  const found = /^(.*) (\d+)시(?: (\d+)분)?$/.exec(base);
  if (!found) return base;
  const [, day, hourText, minute] = found;
  const hour = Number(hourText);
  const period = hour < 12 ? "오전" : "오후";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${day} ${period} ${hour12}시${minute ? ` ${minute}분` : ""}`;
}

/** "12.2(화) 19시" (보낸 제안 목록, 모집 마감 문구) */
export function compactDateTime(iso: string) {
  return formatMatchDateTime(iso).replace(" (", "(");
}

/**
 * 응답 기한까지 남은 시간. 1시간 이하면 분으로 적고 urgent(빨강)입니다.
 * 그보다 많이 남았으면 분은 버리고 시간만 적습니다.
 * 예: "3분 남음", "57분 남음", "14시간 남음"
 */
export function remainingTime(deadline: string, now = Date.now()) {
  const left = new Date(deadline).getTime() - now;
  if (left <= 0) return { label: "기한 만료", urgent: true };
  if (left <= 3_600_000) {
    const minutes = Math.max(1, Math.floor(left / 60_000));
    return { label: `${minutes}분 남음`, urgent: true };
  }
  return { label: `${Math.floor(left / 3_600_000)}시간 남음`, urgent: false };
}

/**
 * 목록에 보여 줄 상태. 응답 대기인데 모집 마감(proposalClosesAt)이 지났으면
 * 수락할 수 없으므로 기한 만료로 봅니다.
 */
export function shownStatus(
  proposal: MatchProposal,
  now: number,
): ProposalStatus {
  return proposal.status === "PENDING" &&
    time(proposalClosesAt(proposal)) <= now
    ? "EXPIRED"
    : proposal.status;
}

/** 응답이 끝난 시각. 응답하지 않고 만료됐으면 응답 기한 */
function endedAt(proposal: MatchProposal) {
  return time(proposal.respondedAt ?? proposalClosesAt(proposal));
}

/**
 * 받은 제안(PLY-01-03)과 보낸 제안(PLY-01-04) 목록의 순서.
 * 응답 대기는 마감이 가까운 순으로 위에, 끝난 제안(수락, 거절, 기한 만료, 취소)은 최근에 끝난 순으로 아래에 둡니다.
 */
export function proposalsOf(
  proposals: MatchProposal[],
  direction: ProposalDirection,
  now: number,
) {
  const mine = proposals.filter((item) => item.direction === direction);
  const waiting = mine
    .filter((item) => shownStatus(item, now) === "PENDING")
    .sort((a, b) => time(proposalClosesAt(a)) - time(proposalClosesAt(b)));
  const ended = mine
    .filter((item) => shownStatus(item, now) !== "PENDING")
    .sort((a, b) => endedAt(b) - endedAt(a));
  return [...waiting, ...ended];
}

export type BadgeTone = "brand" | "blue" | "neutral";

/** 제안의 상태 배지 */
export const proposalStatusBadges: Record<
  ProposalStatus,
  { label: string; variant: BadgeTone }
> = {
  PENDING: { label: "응답 대기", variant: "blue" },
  ACCEPTED: { label: "수락", variant: "brand" },
  REJECTED: { label: "거절", variant: "neutral" },
  EXPIRED: { label: "기한 만료", variant: "neutral" },
  CANCELED: { label: "취소", variant: "neutral" },
};

/** 보낸 제안 한 줄의 설명. 예: "12.2(화) 19시, 단식" */
export function sentProposalDescription(proposal: MatchProposal) {
  return `${compactDateTime(proposal.startsAt)}, ${matchFormatLabels[proposal.format]}`;
}

/** 제안한 경기의 모집 배지. 예: "모집중 2/4" */
export function recruitBadgeLabel(proposal: MatchProposal) {
  const state =
    proposal.activeCount < proposal.capacity ? "모집중" : "모집 마감";
  return `${state} ${proposal.activeCount}/${proposal.capacity}`;
}

/** 경기 조건. 예: ["복식", "NTRP 3.0 이상"] */
export function proposalRequirements(proposal: MatchProposal) {
  return [
    matchFormatLabels[proposal.format],
    formatNtrpRange(proposal.ntrpMin, proposal.ntrpMax),
  ];
}

/**
 * 모집 마감 시각: 응답 기한과 기존 매치의 모집 마감 중 이른 시각.
 * 이 시각이 지나면 제안을 수락할 수 없습니다.
 */
export function proposalClosesAt(proposal: MatchProposal) {
  const { respondBy, recruitClosesAt } = proposal;
  if (!recruitClosesAt) return respondBy;
  return time(recruitClosesAt) < time(respondBy) ? recruitClosesAt : respondBy;
}

/** 코트 주소. 주소가 없으면 "서울 서초구" */
export function courtAddressLabel(proposal: MatchProposal) {
  return proposal.courtAddress ?? `서울 ${proposal.courtDistrict}`;
}

/** 1인 참가비. 예: "1인 10,000원", 0원이면 "참가비 없음" */
export function feePerPersonLabel(fee: number) {
  return fee === 0 ? "참가비 없음" : `1인 ${fee.toLocaleString("ko-KR")}원`;
}
