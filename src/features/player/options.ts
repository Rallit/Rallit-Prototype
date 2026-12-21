import type { MatchFormat } from "@/apis/matches.types";
import type { ReviewTag, TimeSlot } from "@/apis/players.types";
import { matchFormatLabels, timeSlotLabels } from "./format";

// 활동 지역·선호 시간대·경기 방식 선택지와 후기 태그 정렬입니다.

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

/** 선택지 목록에서 값을 넣거나 뺍니다. */
export function toggleValue<T>(values: readonly T[], value: T): T[] {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}

/** 많이 받은 후기 태그 순서 */
export function sortReviewTags(counts: Partial<Record<ReviewTag, number>>) {
  return (Object.entries(counts) as [ReviewTag, number][])
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);
}
