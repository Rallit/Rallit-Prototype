import type { AuthUser } from "@/apis/auth.types";
import type { MatchFormat } from "@/apis/matches.types";
import type { MyProfileInput } from "@/apis/my.types";
import type { AgeGroup, Gender, Ntrp } from "@/apis/onboarding.types";
import type {
  PlayerPreferencesInput,
  PlayerProfile,
  TimeSlot,
} from "@/apis/players.types";

// 프로필 수정(MY-01-03) 폼의 값과 검사입니다.
// 기본 정보(닉네임·성별·연령대·구력·NTRP)는 profiles에, 매치 제안 받기와 선호 조건은 save_player_preferences로 저장합니다.
// 사진은 화면에서만 바꿔 보여 주고 저장하지 않습니다.

export type YearMonth = { year: number; month: number };

export type ProfileEditDraft = {
  nickname: string;
  gender: Gender | null;
  ageGroup: AgeGroup | null;
  tennisStart: YearMonth | null;
  ntrp: Ntrp | null;
  /** 매치 제안 받기 */
  acceptsProposals: boolean;
  preferredFormats: MatchFormat[];
  sameGenderOnly: boolean;
  activityDistricts: string[];
  preferredTimeSlots: TimeSlot[];
};

/** "2024-03" -> { year: 2024, month: 3 } */
function parseYearMonth(value: string | null | undefined): YearMonth | null {
  if (!value) return null;
  const [year, month] = value.split("-").map(Number);
  return Number.isFinite(year) && Number.isFinite(month)
    ? { year, month }
    : null;
}

function formatYearMonth({ year, month }: YearMonth) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

/** 지금 저장된 값으로 폼을 채웁니다. */
export function draftFrom(
  user: AuthUser,
  player: PlayerProfile | null,
): ProfileEditDraft {
  return {
    nickname: user.nickname,
    gender: user.profile?.gender ?? player?.gender ?? null,
    ageGroup: user.profile?.ageGroup ?? player?.ageGroup ?? null,
    tennisStart: parseYearMonth(
      user.profile?.tennisStartedOn ?? player?.tennisStartedOn,
    ),
    ntrp: user.profile?.ntrp ?? player?.ntrp ?? null,
    acceptsProposals: player?.acceptsProposals ?? false,
    preferredFormats: player?.preferredFormats ?? [],
    sameGenderOnly: player?.sameGenderOnly ?? false,
    activityDistricts: [...(player?.activityDistricts ?? [])].sort((a, b) =>
      a.localeCompare(b, "ko"),
    ),
    preferredTimeSlots: player?.preferredTimeSlots ?? [],
  };
}

/** 기본 정보 저장값. 빠진 값이 있으면 null */
export function toProfileInput(draft: ProfileEditDraft): MyProfileInput | null {
  if (!draft.gender || !draft.ageGroup || !draft.tennisStart || !draft.ntrp) {
    return null;
  }
  return {
    nickname: draft.nickname,
    gender: draft.gender,
    ageGroup: draft.ageGroup,
    tennisStartedOn: formatYearMonth(draft.tennisStart),
    ntrp: draft.ntrp,
  };
}

/** 선호 조건과 매치 제안 받기 저장값 */
export function toPreferencesInput(
  draft: ProfileEditDraft,
): PlayerPreferencesInput {
  return {
    activityDistricts: draft.activityDistricts,
    preferredTimeSlots: draft.preferredTimeSlots,
    preferredFormats: draft.preferredFormats,
    sameGenderOnly: draft.sameGenderOnly,
    acceptsProposals: draft.acceptsProposals,
  };
}

function sameValues<T>(a: readonly T[], b: readonly T[]) {
  return a.length === b.length && a.every((value) => b.includes(value));
}

/** 선호 조건이나 매치 제안 받기가 바뀌었는지 (save_player_preferences 저장이 필요한지) */
export function isPreferencesChanged(a: ProfileEditDraft, b: ProfileEditDraft) {
  return (
    a.acceptsProposals !== b.acceptsProposals ||
    a.sameGenderOnly !== b.sameGenderOnly ||
    !sameValues(a.preferredFormats, b.preferredFormats) ||
    !sameValues(a.activityDistricts, b.activityDistricts) ||
    !sameValues(a.preferredTimeSlots, b.preferredTimeSlots)
  );
}

/** 기본 정보가 바뀌었는지 (profiles 저장이 필요한지) */
export function isBasicChanged(a: ProfileEditDraft, b: ProfileEditDraft) {
  return (
    a.nickname !== b.nickname ||
    a.gender !== b.gender ||
    a.ageGroup !== b.ageGroup ||
    a.tennisStart?.year !== b.tennisStart?.year ||
    a.tennisStart?.month !== b.tennisStart?.month ||
    a.ntrp !== b.ntrp
  );
}
