import type { MatchFormat } from "@/apis/matches.types";

// 인원 미달 후속 조치(MCH-02-06)의 선택지입니다. 매치 취소는 취소 모달을 사유 '인원 부족'으로 엽니다.

export type UnderfilledChoice = "EXTEND" | "CANCEL" | "PROCEED";

export const underfilledOptions: { value: UnderfilledChoice; label: string }[] =
  [
    { value: "EXTEND", label: "마감 연장 후 모집 계속하기" },
    { value: "CANCEL", label: "매치 취소" },
    { value: "PROCEED", label: "지금 인원으로 진행" },
  ];

/** 경기 결과를 낼 수 있는 최소 인원입니다. 복식 4명, 단식·랠리 2명(DB의 private.capacity_for와 같습니다). */
export function minPlayers(format: MatchFormat) {
  return format === "DOUBLES" || format === "MIXED_DOUBLES" ? 4 : 2;
}

/**
 * 고를 수 있는 선택지입니다. 확정 인원이 경기 최소 인원보다 적으면
 * '지금 인원으로 진행'을 빼서 결과를 낼 수 없는 매치가 확정되지 않게 합니다.
 */
export function availableUnderfilledOptions(match: {
  format: MatchFormat;
  confirmedCount: number;
}) {
  const canProceed = match.confirmedCount >= minPlayers(match.format);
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
