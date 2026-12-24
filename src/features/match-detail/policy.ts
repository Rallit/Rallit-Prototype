import type { ApplyState } from "./eligibility";

// 매치 상세와 참가 신청 시트에 보여 줄 취소 규정과 아래 버튼 글자입니다.
// 결제가 없어서(호스트가 수락하면 바로 참가 확정) Figma의 환불 규정 대신 취소 규정을 보여 줍니다.
// 기준은 DB의 cancel_match_application과 같습니다: 수락 대기 중인 신청과 참가 확정 모두 경기 시작 전까지 취소할 수 있습니다.

export const CANCEL_POLICY_TITLE = "취소 규정";

export const CANCEL_POLICY_LINES = [
  "호스트 수락 전: 언제든 취소할 수 있어요",
  "호스트 수락 후: 참가가 확정되고, 경기 시작 전까지 취소할 수 있어요",
] as const;

/** 가격 아래 안내. Figma의 "호스트 수락 후 입금 안내"를 결제 없는 흐름에 맞췄습니다. */
export const PRICE_NOTE = "호스트 수락 후 참가 확정";

export const APPLIED_TOAST = "호스트가 수락하면 알려드릴게요";

/** 버튼이 막힌 이유. 모집 마감은 버튼 글자로 알려 주므로 없습니다. */
export function blockedMessage(state: ApplyState): string | null {
  switch (state.kind) {
    // Figma HOME-02-06 문구
    case "GENDER":
    case "PRIVATE":
      return "이 매치는 신청할 수 없어요.";
    case "FULL":
      return "신청할 수 있는 자리가 없어요.";
    case "REJECTED":
      return "거절된 매치는 다시 신청할 수 없어요.";
    default:
      return null;
  }
}

const APPLY_FAILED_TOAST = "신청하지 못했어요. 잠시 후 다시 시도해 주세요.";

/**
 * 신청 실패 문구. DB(apply_to_match)가 알려 주는 한국어 사유는 그대로 보여 주고,
 * 네트워크 오류처럼 영어로 오는 메시지는 일반 안내로 바꿉니다.
 */
export function applyErrorMessage(error: unknown) {
  const message =
    error && typeof error === "object" && "message" in error
      ? String(error.message)
      : "";
  return /[가-힣]/.test(message) ? message : APPLY_FAILED_TOAST;
}

export type ApplyButton =
  | { kind: "link"; label: string }
  | { kind: "apply"; label: string }
  | { kind: "disabled"; label: string };

/** 아래 버튼. 방금 이 화면에서 신청했으면 Figma HOME-02-05처럼 "수락 대기중"으로 막아 둡니다. */
export function applyButton(
  state: ApplyState,
  options: { justApplied: boolean; canceled: boolean },
): ApplyButton {
  if (options.justApplied) return { kind: "disabled", label: "수락 대기중" };
  switch (state.kind) {
    case "HOST":
      return { kind: "link", label: "매치 관리하기" };
    case "JOINED":
      return { kind: "link", label: "신청 현황 보기" };
    case "CLOSED":
      return {
        kind: "disabled",
        label: options.canceled ? "취소된 매치" : "모집 마감",
      };
    case "REJECTED":
    case "PRIVATE":
    case "GENDER":
    case "FULL":
      return { kind: "disabled", label: "신청하기" };
    case "OPEN":
      return { kind: "apply", label: "신청하기" };
  }
}
