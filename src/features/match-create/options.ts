import type { MatchFormat } from "@/apis/matches.types";
import type { AgeGroup, Ntrp } from "@/apis/onboarding.types";

// 매치 정보(HOME-04) 화면의 선택지와 입력값 변환입니다.

/** 매치 유형 칩(Figma 순서) */
export const FORMAT_OPTIONS: { value: MatchFormat; label: string }[] = [
  { value: "SINGLES", label: "단식" },
  { value: "RALLY", label: "랠리" },
  { value: "DOUBLES", label: "복식" },
  { value: "MIXED_DOUBLES", label: "혼합복식" },
];

export const FORMAT_LABELS: Record<MatchFormat, string> = {
  SINGLES: "단식",
  RALLY: "랠리",
  DOUBLES: "복식",
  MIXED_DOUBLES: "혼합복식",
};

/** 선호 나이대 칩 */
export const AGE_OPTIONS: { value: AgeGroup; label: string }[] = [
  { value: "TEENS", label: "10대" },
  { value: "TWENTIES", label: "20대" },
  { value: "THIRTIES", label: "30대" },
  { value: "FORTIES", label: "40대" },
  { value: "FIFTIES", label: "50대" },
  { value: "SIXTIES_OR_OLDER", label: "60대 이상" },
];

/** 권장 NTRP 슬라이더: 1.0부터 4.0+까지 0.5 간격. 4.0은 "4.0+"(상한 없음)입니다. */
export const NTRP_MIN = 1;
export const NTRP_MAX = 4;
export const NTRP_STEP = 0.5;

export function formatNtrpTick(value: number) {
  return value >= NTRP_MAX ? "4.0+" : value.toFixed(1);
}

/** 권장 NTRP 기본값: 내 NTRP 앞뒤 0.5. NTRP를 모르면 전체 범위 */
export function defaultNtrpRange(hostNtrp: Ntrp | null): [number, number] {
  if (!hostNtrp) return [NTRP_MIN, NTRP_MAX];
  const value = Number(hostNtrp.replace("+", ""));
  return [
    Math.max(NTRP_MIN, value - NTRP_STEP),
    Math.min(NTRP_MAX, value + NTRP_STEP),
  ];
}

/** 참가비 상한(원) */
export const FEE_MAX = 100_000;

/** 참가비 입력 글자를 숫자만 남기고 쉼표를 넣습니다. 상한을 넘으면 상한으로 맞춥니다. */
export function formatFeeInput(text: string) {
  const digits = text.replace(/\D/g, "");
  if (!digits) return "";
  return Math.min(Number(digits), FEE_MAX).toLocaleString("ko-KR");
}

/** 참가비 입력 글자 -> 원. 비어 있으면 0원 */
export function parseFeeInput(text: string) {
  const digits = text.replace(/\D/g, "");
  return digits ? Math.min(Number(digits), FEE_MAX) : 0;
}
