export type Gender = "MALE" | "FEMALE";

export type AgeGroup =
  | "TEENS"
  | "TWENTIES"
  | "THIRTIES"
  | "FORTIES"
  | "FIFTIES"
  | "SIXTIES_OR_OLDER";

export type Ntrp = "1.0" | "1.5" | "2.0" | "2.5" | "3.0" | "3.5" | "4.0+";

/** 온보딩 1단계(기본프로필)와 2단계(실력)에서 받아 profiles에 저장하는 정보입니다. 3단계 선호 조건은 players.types.ts의 PlayerPreferencesInput입니다. */
export type OnboardingProfile = {
  gender: Gender;
  ageGroup: AgeGroup;
  /** 테니스 시작 연월. 예: "2024-03" */
  tennisStartedOn: string;
  ntrp: Ntrp;
};

export type OnboardingRequest = OnboardingProfile & { nickname: string };
