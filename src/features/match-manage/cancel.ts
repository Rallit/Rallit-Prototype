import type { CancelReason } from "@/apis/matches.types";

// 매치 취소 모달(MCH-02-07)의 사유 선택지와 입력 규칙, 취소된 매치에 보여 줄 사유 문구입니다.

export const CANCEL_DETAIL_MAX = 100;

export const cancelReasonOptions: { value: CancelReason; label: string }[] = [
  { value: "WEATHER", label: "날씨 문제" },
  { value: "COURT_CHANGED", label: "코트 예약 취소 또는 변경" },
  { value: "NOT_ENOUGH_PLAYERS", label: "인원 부족" },
  { value: "PERSONAL", label: "개인 일정 또는 부상" },
  { value: "OTHER", label: "기타(직접 입력)" },
];

/** 취소된 매치(MCH-02-08)의 사유 이름. 기타는 직접 입력한 내용 */
const reasonNames: Record<CancelReason, string> = {
  WEATHER: "날씨 문제",
  COURT_CHANGED: "코트 예약 취소 또는 변경",
  NOT_ENOUGH_PLAYERS: "인원 부족",
  PERSONAL: "개인 일정 또는 부상",
  OTHER: "기타",
};

export function cancelReasonLabel(value: CancelReason | null) {
  return cancelReasonOptions.find((option) => option.value === value)?.label;
}

/** 호스트 화면(MCH-02-08)의 사유: "인원 부족", 기타는 입력한 내용 */
export function cancelReasonText(
  reason: CancelReason | null,
  detail: string | null,
) {
  if (reason === "OTHER" && detail) return detail;
  return reason ? reasonNames[reason] : "사유 없음";
}

/** 참가자 화면(MCH-04-05)의 사유: "인원 부족으로 인한 취소", 기타는 입력한 내용 */
export function guestCancelReasonText(
  reason: CancelReason | null,
  detail: string | null,
) {
  if (reason === "OTHER" && detail) return detail;
  return reason ? guestReasonTexts[reason] : "호스트가 매치를 취소했어요";
}

const guestReasonTexts: Record<CancelReason, string> = {
  WEATHER: "날씨 문제로 인한 취소",
  COURT_CHANGED: "코트 예약 취소 또는 변경으로 인한 취소",
  NOT_ENOUGH_PLAYERS: "인원 부족으로 인한 취소",
  PERSONAL: "개인 일정 또는 부상으로 인한 취소",
  OTHER: "기타 사유로 인한 취소",
};

/** [매치 취소하기]를 누를 수 있는지: 사유를 골랐고, 기타면 내용을 썼을 때 */
export function canSubmitCancel(reason: CancelReason | null, detail: string) {
  if (!reason) return false;
  if (reason !== "OTHER") return true;
  const trimmed = detail.trim();
  return trimmed.length > 0 && trimmed.length <= CANCEL_DETAIL_MAX;
}

/** 호스트가 매치를 취소할 수 있는지: 취소되지 않았고 아직 시작 전 */
export function canCancelMatch(
  match: { matchState: string; startsAt: string },
  now = Date.now(),
) {
  return (
    match.matchState !== "CANCELED" && new Date(match.startsAt).getTime() > now
  );
}
