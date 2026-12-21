import type { MatchCard } from "@/apis/matches.types";
import { formatNtrpRange, matchFormatLabels } from "@/features/player/format";
import { clockLabel, seoulTime } from "./time";

// 홈 목록, 결과 입력 배너, 매치 상세에 보여 줄 글자입니다.

type FormatCondition = Pick<
  MatchCard,
  "format" | "sameGenderOnly" | "hostGender"
>;

/** 경기 방식과 성별 조건. 동성만 모집하는 단식·복식은 "남자복식"처럼 호스트 성별을 붙입니다. */
export function matchFormatCondition(match: FormatCondition) {
  const gendered =
    match.sameGenderOnly &&
    (match.format === "SINGLES" || match.format === "DOUBLES") &&
    match.hostGender !== null;
  const prefix = gendered
    ? match.hostGender === "MALE"
      ? "남자"
      : "여자"
    : "";
  return `${prefix}${matchFormatLabels[match.format]}`;
}

/** 매치 카드와 상세의 조건 줄. 예: ["혼합복식", "NTRP 2.0 이상"] */
export function matchConditionDetails(match: MatchCard) {
  return [
    matchFormatCondition(match),
    formatNtrpRange(match.ntrpMin, match.ntrpMax),
  ];
}

/** 결과 입력 배너의 일시. 예: "11월 27일(토) 14:00-16:00" */
export function bannerDateLabel(startsAt: string, endsAt: string) {
  const { month, day, weekday } = seoulTime(startsAt);
  return `${month}월 ${day}일(${weekday}) ${clockLabel(startsAt)}-${clockLabel(endsAt)}`;
}

/** "14시", 분이 있으면 "14시 30분" */
function hourText(iso: string) {
  const { hour, minute } = seoulTime(iso);
  return minute === 0 ? `${hour}시` : `${hour}시 ${minute}분`;
}

/** 매치 상세의 모집 마감 안내. 예: "12.22(금) 14시 모집 마감" */
export function recruitClosingLabel(recruitClosesAt: string) {
  const { month, day, weekday } = seoulTime(recruitClosesAt);
  return `${month}.${day}(${weekday}) ${hourText(recruitClosesAt)} 모집 마감`;
}

/** 참가 신청 시트 요약의 날짜. 예: "12.23(토)" */
export function summaryDateLabel(startsAt: string) {
  const { month, day, weekday } = seoulTime(startsAt);
  return `${month}.${day}(${weekday})`;
}

/** 참가 신청 시트 요약의 시간. 예: "14:00 - 19:00" */
export function summaryTimeLabel(startsAt: string, endsAt: string) {
  return `${clockLabel(startsAt)} - ${clockLabel(endsAt)}`;
}

/** 카카오맵에서 코트를 찾는 링크. 좌표가 있으면 그 위치를, 없으면 이름으로 검색합니다. */
export function kakaoMapUrl(match: MatchCard) {
  if (match.courtLatitude !== null && match.courtLongitude !== null) {
    return `https://map.kakao.com/link/map/${encodeURIComponent(match.courtName)},${match.courtLatitude},${match.courtLongitude}`;
  }
  return `https://map.kakao.com/link/search/${encodeURIComponent(match.courtName)}`;
}
