// ONB-01-02 서비스 소개, ONB-04-07 온보딩 완료 문구입니다.
export const INTRO_COPY = {
  service: {
    titleWithName: (name: string) => `${name}님에게\n딱 맞는 매치를 찾아보세요`,
    titleWithoutName: "딱 맞는 매치를\n찾아보세요",
    startLabel: "시작하기",
  },
  complete: {
    title: "랠릿에서 인생 매치를\n경험해보세요!",
  },
} as const;

/** 온보딩 완료 화면을 보여 준 뒤 홈으로 넘어가기까지의 시간(ONB-04-07) */
export const ONBOARDING_COMPLETE_DELAY_MS = 2000;
