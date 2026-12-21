import type { MatchFormat } from "@/apis/matches.types";
import type { Gender } from "@/apis/onboarding.types";

// 모집 인원(남자, 여자) 계산입니다. 모집 인원은 호스트를 뺀 인원입니다.
// 단식·랠리는 1명, 복식·혼합복식은 3명을 모집합니다.
// 혼합복식은 호스트를 포함해 남자 2명, 여자 2명이어야 합니다.
// 동성만 모집하면 호스트와 다른 성별은 0명입니다.

export type RecruitInput = {
  format: MatchFormat | null;
  sameGenderOnly: boolean;
  recruitMale: number;
  recruitFemale: number;
};

/** 호스트를 포함한 정원 */
export function capacityFor(format: MatchFormat) {
  return format === "DOUBLES" || format === "MIXED_DOUBLES" ? 4 : 2;
}

/** 모집할 인원(호스트 제외). 유형을 고르기 전에는 가장 큰 값(3명) */
export function recruitTotal(format: MatchFormat | null) {
  return format ? capacityFor(format) - 1 : 3;
}

type StepperLimit = { max: number; disabled: boolean };

/** 남자·여자 스테퍼의 상한과 비활성 여부 */
export function recruitLimits(
  input: RecruitInput,
  hostGender: Gender | null,
): { male: StepperLimit; female: StepperLimit } {
  const total = recruitTotal(input.format);
  const sameGender = input.sameGenderOnly && hostGender !== null;
  const genderCap = (gender: Gender) => {
    if (sameGender && gender !== hostGender) return 0;
    if (input.format === "MIXED_DOUBLES" && hostGender !== null) {
      return gender === hostGender ? 1 : 2;
    }
    return total;
  };
  const maleMax = Math.min(genderCap("MALE"), total - input.recruitFemale);
  const femaleMax = Math.min(genderCap("FEMALE"), total - input.recruitMale);
  return {
    male: {
      max: Math.max(0, maleMax),
      disabled: sameGender && hostGender !== "MALE",
    },
    female: {
      max: Math.max(0, femaleMax),
      disabled: sameGender && hostGender !== "FEMALE",
    },
  };
}

/**
 * 유형이나 동성만을 바꾼 뒤 인원을 맞춥니다.
 * 혼합복식은 필요한 인원을 바로 채우고, 동성만이면 다른 성별을 0명으로 합니다.
 */
export function normalizeRecruit<T extends RecruitInput>(
  input: T,
  hostGender: Gender | null,
): T {
  if (input.format === "MIXED_DOUBLES" && hostGender !== null) {
    return {
      ...input,
      recruitMale: hostGender === "MALE" ? 1 : 2,
      recruitFemale: hostGender === "FEMALE" ? 1 : 2,
    };
  }

  const total = recruitTotal(input.format);
  let male = input.recruitMale;
  let female = input.recruitFemale;
  if (input.sameGenderOnly && hostGender === "MALE") female = 0;
  if (input.sameGenderOnly && hostGender === "FEMALE") male = 0;
  female = Math.min(female, total);
  male = Math.min(male, total - female);
  return { ...input, recruitMale: male, recruitFemale: female };
}

/** 모집 인원이 맞는지 */
export function isRecruitValid(input: RecruitInput, hostGender: Gender | null) {
  if (!input.format || hostGender === null) return false;
  const { recruitMale: male, recruitFemale: female } = input;
  if (male < 0 || female < 0) return false;
  if (male + female !== capacityFor(input.format) - 1) return false;
  if (input.format === "MIXED_DOUBLES") {
    if (input.sameGenderOnly) return false;
    const totalMale = male + (hostGender === "MALE" ? 1 : 0);
    const totalFemale = female + (hostGender === "FEMALE" ? 1 : 0);
    if (totalMale !== 2 || totalFemale !== 2) return false;
  }
  if (input.sameGenderOnly) {
    return hostGender === "MALE" ? female === 0 : male === 0;
  }
  return true;
}
