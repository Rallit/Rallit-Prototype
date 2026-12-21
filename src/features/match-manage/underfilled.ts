import type { MatchFormat } from "@/apis/matches.types";

// 인원 미달 후속 조치(MCH-02-06)의 선택지입니다. 매치 취소는 취소 모달을 사유 '인원 부족'으로 엽니다.

export type UnderfilledChoice = "EXTEND" | "CANCEL" | "PROCEED";

export const underfilledOptions: { value: UnderfilledChoice; label: string }[] =
  [
    { value: "EXTEND", label: "마감 연장 후 모집 계속하기" },
    { value: "CANCEL", label: "매치 취소" },
    { value: "PROCEED", label: "지금 인원으로 진행" },
  ];

/** '지금 인원으로 진행'에 필요한 확정 인원(호스트 포함). DB public.decide_underfilled_match와 같습니다. */
export const PROCEED_MIN_PLAYERS = 2;

/**
 * 고를 수 있는 선택지입니다. 확정 인원이 2명보다 적으면
 * '지금 인원으로 진행'을 빼서 혼자 남은 매치가 확정되지 않게 합니다.
 */
export function availableUnderfilledOptions(match: {
  format: MatchFormat;
  confirmedCount: number;
}) {
  const canProceed = match.confirmedCount >= PROCEED_MIN_PLAYERS;
  return underfilledOptions.filter(
    (option) => option.value !== "PROCEED" || canProceed,
  );
}

export const underfilledDoneMessages: Record<
  Exclude<UnderfilledChoice, "CANCEL">,
  string
> = {
  EXTEND: "모집 마감을 연장했어요",
  PROCEED: "지금 인원으로 매치를 확정했어요",
};
