// 온보딩 단계의 제목과, 단계를 브라우저 기록에 남기는 로직입니다.
// 단계를 넘길 때마다 기록을 하나 쌓아, 휴대폰의 뒤로 가기로 이전 단계에 돌아가게 합니다.

export const onboardingSteps = [
  { title: "기본프로필" },
  { title: "실력" },
  { title: "선호하는 매칭" },
] as const;

export const lastOnboardingStep = onboardingSteps.length - 1;

export function onboardingStepDescription(step: number, nickname: string) {
  if (step === 1) return `${nickname}께 맞는 매치를 추천해 드릴게요`;
  if (step === 2) return "마이페이지에서 변경 가능";
  return "다른 플레이어들이 매칭시 확인할 정보예요";
}

type OnboardingHistoryState = { onboardingStep: number };

export function onboardingStepState(step: number): OnboardingHistoryState {
  return { onboardingStep: step };
}

/** 브라우저 기록에 남긴 단계를 읽습니다. 없거나 잘못된 값이면 첫 단계입니다. */
export function readOnboardingStep(state: unknown) {
  if (typeof state !== "object" || state === null) return 0;
  const step = (state as Partial<OnboardingHistoryState>).onboardingStep;
  return typeof step === "number" &&
    Number.isInteger(step) &&
    step >= 0 &&
    step <= lastOnboardingStep
    ? step
    : 0;
}
