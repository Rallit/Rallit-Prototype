import type { MatchFormat } from "@/apis/matches.types";
import type {
  PlayerProfileInput,
  ProposalPlayer,
  ReviewTag,
  TimeSlot,
} from "@/apis/players.types";
import { matchFormatLabels, timeSlotLabels } from "./format";

// 프로필 완성 화면의 선택지와 '나와 맞는 플레이어' 필터입니다.

/** 서울 자치구. DB의 활동 지역 검사와 같은 목록입니다. */
export const SEOUL_DISTRICTS = [
  "강남구",
  "강동구",
  "강북구",
  "강서구",
  "관악구",
  "광진구",
  "구로구",
  "금천구",
  "노원구",
  "도봉구",
  "동대문구",
  "동작구",
  "마포구",
  "서대문구",
  "서초구",
  "성동구",
  "성북구",
  "송파구",
  "양천구",
  "영등포구",
  "용산구",
  "은평구",
  "종로구",
  "중구",
  "중랑구",
] as const;

export const MAX_ACTIVITY_DISTRICTS = 3;

export const timeSlotOptions = (Object.keys(timeSlotLabels) as TimeSlot[]).map(
  (value) => ({ value, label: timeSlotLabels[value] }),
);

export const matchFormatOptions = (
  Object.keys(matchFormatLabels) as MatchFormat[]
).map((value) => ({ value, label: matchFormatLabels[value] }));

/** 프로필 완성 조건: 활동 지역 1~3개, 선호 시간대와 경기 방식 하나 이상 */
export function isProfileInputComplete(input: PlayerProfileInput) {
  return (
    input.activityDistricts.length >= 1 &&
    input.activityDistricts.length <= MAX_ACTIVITY_DISTRICTS &&
    input.preferredTimeSlots.length >= 1 &&
    input.preferredFormats.length >= 1
  );
}

/** 선택지 목록에서 값을 넣거나 뺍니다. */
export function toggleValue<T>(values: readonly T[], value: T): T[] {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}

export type MatchingFilter =
  "ALL" | "SIMILAR_LEVEL" | "SAME_AREA" | "TIME_MATCH";

export const matchingFilterOptions: { value: MatchingFilter; label: string }[] =
  [
    { value: "ALL", label: "전체" },
    { value: "SIMILAR_LEVEL", label: "실력 비슷" },
    { value: "SAME_AREA", label: "같은 지역" },
    { value: "TIME_MATCH", label: "시간 맞음" },
  ];

function matches(player: ProposalPlayer, filter: MatchingFilter) {
  if (filter === "SIMILAR_LEVEL") return player.similarLevel;
  if (filter === "SAME_AREA") return player.sameArea;
  if (filter === "TIME_MATCH") return player.timeMatch;
  return player.similarLevel || player.sameArea || player.timeMatch;
}

/** '나와 맞는 플레이어' 목록. 전체는 셋 중 하나라도 맞는 사람입니다. */
export function filterMatchingPlayers(
  players: ProposalPlayer[],
  filter: MatchingFilter,
) {
  return players.filter((player) => matches(player, filter));
}

/**
 * 카드에 붙일 맞는 이유 한 개. 필터를 골랐으면 그 이유를,
 * 전체에서는 드문 이유(같은 지역, 시간 맞음, 실력 비슷 순)를 먼저 보여 줍니다.
 */
export function matchingReasonLabel(
  player: ProposalPlayer,
  filter: MatchingFilter,
) {
  if (filter !== "ALL") {
    return matchingFilterOptions.find((option) => option.value === filter)
      ?.label;
  }
  if (player.sameArea) return "같은 지역";
  if (player.timeMatch) return "시간 맞음";
  if (player.similarLevel) return "실력 비슷";
  return undefined;
}

/** 많이 받은 후기 태그 순서 */
export function sortReviewTags(counts: Partial<Record<ReviewTag, number>>) {
  return (Object.entries(counts) as [ReviewTag, number][])
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);
}
