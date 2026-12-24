import type { MatchFormat } from "@/apis/matches.types";
import type {
  AgeGroup,
  Gender,
  Ntrp,
  OnboardingRequest,
} from "@/apis/onboarding.types";
import type { PlayerPreferencesInput, TimeSlot } from "@/apis/players.types";

// 온보딩 3단계의 입력값과 저장 요청을 만드는 로직입니다.
// 1단계 기본프로필, 2단계 실력, 3단계 선호하는 매칭 순서로 받습니다.

export type BasicProfileDraft = {
  nickname: string;
  gender: Gender | null;
  ageGroup: AgeGroup | null;
};

export type TennisStartMonth = { year: number; month: number };

export type SkillDraft = {
  tennisStart: TennisStartMonth | null;
  ntrp: Ntrp;
};

export type PreferenceDraft = {
  formats: MatchFormat[];
  /** 동성만. 켜면 혼합복식을 고를 수 없습니다. */
  sameGenderOnly: boolean;
  /** 서울 자치구 1~3개 */
  districts: string[];
  timeSlots: TimeSlot[];
};

export const nicknameMaxLength = 12;

/** Figma ONB-03-01의 처음 선택값입니다. */
export const defaultNtrp: Ntrp = "2.5";

export const emptyPreferenceDraft: PreferenceDraft = {
  formats: [],
  sameGenderOnly: false,
  districts: [],
  timeSlots: [],
};

const mixedDoubles: MatchFormat = "MIXED_DOUBLES";

/** 혼합복식은 남녀가 함께 치므로 '동성만'과 함께 고를 수 없습니다. */
export function isFormatDisabled(draft: PreferenceDraft, format: MatchFormat) {
  return format === mixedDoubles && draft.sameGenderOnly;
}

export function isSameGenderOnlyDisabled(draft: PreferenceDraft) {
  return draft.formats.includes(mixedDoubles);
}

export function isPreferenceReady(draft: PreferenceDraft) {
  return (
    draft.formats.length > 0 &&
    draft.districts.length > 0 &&
    draft.timeSlots.length > 0
  );
}

function formatTennisStartedOn({ year, month }: TennisStartMonth) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function buildOnboardingRequest(
  { nickname, gender, ageGroup }: BasicProfileDraft,
  { tennisStart, ntrp }: SkillDraft,
): OnboardingRequest | null {
  if (!gender || !ageGroup || !tennisStart) return null;

  return {
    nickname,
    gender,
    ageGroup,
    tennisStartedOn: formatTennisStartedOn(tennisStart),
    ntrp,
  };
}

/** 온보딩을 마치면 '경기 제안 받기'를 켭니다. 끄는 곳은 마이페이지(MY-01-03)입니다. */
export function buildPreferencesInput(
  draft: PreferenceDraft,
): PlayerPreferencesInput | null {
  if (!isPreferenceReady(draft)) return null;

  return {
    activityDistricts: draft.districts,
    preferredTimeSlots: draft.timeSlots,
    preferredFormats: draft.formats,
    sameGenderOnly: draft.sameGenderOnly,
    acceptsProposals: true,
  };
}
