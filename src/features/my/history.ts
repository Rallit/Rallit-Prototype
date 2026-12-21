import type { MatchHistoryItem } from "@/apis/my.types";
import { matchManagePath } from "@/features/match/paths";
import { myMatchDetailPath } from "./paths";

// 지난 매치(MY-02-01)의 필터와 마이 메인(MY-01-01)의 목록 나누기입니다.

export type HistoryFilter = "all" | "finished" | "canceled" | "host";

export const historyFilterOptions: { value: HistoryFilter; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "finished", label: "완료" },
  { value: "canceled", label: "취소됨" },
  { value: "host", label: "호스트" },
];

/** 주소의 ?filter= 값을 필터로 바꿉니다. 모르는 값이면 전체 */
export function parseHistoryFilter(value: string | null): HistoryFilter {
  return historyFilterOptions.some((option) => option.value === value)
    ? (value as HistoryFilter)
    : "all";
}

export function filterHistory(
  matches: MatchHistoryItem[],
  filter: HistoryFilter,
) {
  switch (filter) {
    case "finished":
      return matches.filter((match) => match.historyState === "FINISHED");
    case "canceled":
      return matches.filter((match) => match.historyState === "CANCELED");
    case "host":
      return matches.filter((match) => match.isHost);
    default:
      return matches;
  }
}

/** 마이 메인 '지난 매치': 끝났거나 취소된 매치 (내가 연 매치 포함) */
export function pastMatches(matches: MatchHistoryItem[]) {
  return matches.filter((match) => match.historyState !== "ONGOING");
}

/** 마이 메인 '호스팅한 매치': 내가 연 매치 전부 */
export function hostedMatches(matches: MatchHistoryItem[]) {
  return matches.filter((match) => match.isHost);
}

/**
 * 이력 한 줄을 눌렀을 때 갈 곳. 끝났거나 취소된 매치는 지난 매치 상세(MY-02-02),
 * 아직 진행중인 내가 연 매치는 참가 신청자 관리(MCH-02)입니다.
 */
export function historyItemPath(match: MatchHistoryItem) {
  return match.historyState === "ONGOING"
    ? matchManagePath(match.id)
    : myMatchDetailPath(match.id);
}

/** 결과 입력 기한: 경기가 끝나고 72시간 (회의 결정, MCH-05) */
export const RESULT_WINDOW_HOURS = 72;

/**
 * 지난 매치 상세에서 [결과 입력하기]를 보여 줄지.
 * 끝난 랭킹 매치에 내가 확정 참가했고, 정원이 모두 확정됐고, 72시간 안이고, 결과가 아직 없을 때입니다.
 */
export function canEnterResult(
  match: MatchHistoryItem,
  hasResult: boolean,
  now = new Date(),
) {
  return (
    match.historyState === "FINISHED" &&
    match.matchType === "RANKING" &&
    match.myStatus === "CONFIRMED" &&
    match.confirmedCount >= match.capacity &&
    now.getTime() <
      new Date(match.endsAt).getTime() + RESULT_WINDOW_HOURS * 3_600_000 &&
    !hasResult
  );
}
