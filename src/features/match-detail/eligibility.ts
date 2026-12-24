import type {
  MatchDetail,
  MatchParticipant,
  MyParticipation,
} from "@/apis/home.types";
import type { MatchCard, ParticipantStatus } from "@/apis/matches.types";
import type { Gender } from "@/apis/onboarding.types";
import type { PlayerProfile } from "@/apis/players.types";
import { ntrpValue } from "@/features/home/filter";

// 매치 상세 아래 버튼의 상태를 정합니다. 신청할 수 없는 이유는 여섯 가지입니다(12-23 매치 상세 명세):
// 내가 연 매치, 이미 신청함, 모집 마감, 거절당한 매치, 모집하는 성별이 아님, 자리 없음.
// 권장 NTRP와 선호 나이대는 안내일 뿐이라 신청을 막지 않습니다. DB의 apply_to_match 함수와 기준이 같습니다.

const ACTIVE: ParticipantStatus[] = ["PENDING", "PAYMENT_PENDING", "CONFIRMED"];

export type ApplyState =
  /** 내가 연 매치: 신청자 관리로 */
  | { kind: "HOST" }
  /** 이미 신청했거나 참가 중: 내 신청 현황으로 */
  | { kind: "JOINED"; status: ParticipantStatus }
  /** 모집 마감(마감 시각이나 시작 시각이 지남, 취소됨) */
  | { kind: "CLOSED" }
  /** 호스트가 내 신청을 거절한 매치 */
  | { kind: "REJECTED" }
  /** 제안으로 잡힌 매치라 신청을 받지 않음 */
  | { kind: "PRIVATE" }
  /** 모집하는 성별이 아님(HOME-02-06) */
  | { kind: "GENDER" }
  /** 정원이 찼거나 내 성별의 모집 인원이 참 */
  | { kind: "FULL" }
  | { kind: "OPEN" };

/** 내 성별로 신청할 수 있는 자리 수. 성별 모집 인원을 정하지 않은 매치면 null(정원만 봅니다) */
function genderQuota(match: MatchCard, gender: Gender) {
  if (match.recruitMale === null && match.recruitFemale === null) return null;
  return (gender === "MALE" ? match.recruitMale : match.recruitFemale) ?? 0;
}

export function applyState(
  match: MatchDetail,
  participation: MyParticipation | null,
  participants: MatchParticipant[],
  gender: Gender | null,
  userId: string,
  now = Date.now(),
): ApplyState {
  if (match.hostId === userId) return { kind: "HOST" };
  if (participation && ACTIVE.includes(participation.status)) {
    return { kind: "JOINED", status: participation.status };
  }
  if (
    // 정원이 찬 매치(CONFIRMED)는 모집 마감이 아니라 자리 없음으로 봅니다.
    (match.matchState !== "RECRUITING" && match.matchState !== "CONFIRMED") ||
    new Date(match.recruitClosesAt).getTime() <= now ||
    new Date(match.startsAt).getTime() <= now
  ) {
    return { kind: "CLOSED" };
  }
  if (participation?.status === "REJECTED") return { kind: "REJECTED" };
  if (match.origin !== "HOST") return { kind: "PRIVATE" };

  if (match.sameGenderOnly && (!gender || gender !== match.hostGender)) {
    return { kind: "GENDER" };
  }
  const limited = match.recruitMale !== null || match.recruitFemale !== null;
  if (limited && !gender) return { kind: "GENDER" };
  const quota = gender ? genderQuota(match, gender) : null;
  if (quota === 0) return { kind: "GENDER" };

  // 모집 인원은 호스트를 뺀 인원이라 호스트를 빼고 셉니다.
  const taken = participants.filter(
    (participant) => !participant.isHost && participant.gender === gender,
  ).length;
  if (
    match.matchState === "CONFIRMED" ||
    match.activeCount >= match.capacity ||
    (quota !== null && taken >= quota)
  ) {
    return { kind: "FULL" };
  }
  return { kind: "OPEN" };
}

export type EligibilityViewer = Pick<
  PlayerProfile,
  "gender" | "ageGroup" | "ntrp"
>;

/**
 * 모집 조건(성별, 선호 나이대, 권장 NTRP)에 맞지 않는 이유. 맞으면 null
 * 추천 게스트와 랭킹 매치 상대 찾기처럼 조건에 맞는 것만 골라 보여 줄 때 씁니다. 신청을 막는 기준은 applyState입니다.
 */
export function ineligibleReason(
  match: MatchCard,
  viewer: EligibilityViewer | null,
): string | null {
  const gender = viewer?.gender ?? null;
  if (
    match.sameGenderOnly &&
    (gender === null || gender !== match.hostGender)
  ) {
    return "동성만 신청할 수 있는 매치예요.";
  }
  if (match.recruitMale !== null || match.recruitFemale !== null) {
    const quota =
      gender === "MALE"
        ? (match.recruitMale ?? 0)
        : gender === "FEMALE"
          ? (match.recruitFemale ?? 0)
          : 0;
    if (quota === 0) return "모집하는 성별이 아니에요.";
  }
  if (
    match.preferredAgeGroups.length > 0 &&
    (!viewer?.ageGroup || !match.preferredAgeGroups.includes(viewer.ageGroup))
  ) {
    return "선호 나이대가 맞지 않는 매치예요.";
  }
  if (match.ntrpMin !== null || match.ntrpMax !== null) {
    const ntrp = ntrpValue(viewer?.ntrp ?? null);
    if (
      ntrp === null ||
      ntrp < (match.ntrpMin ?? 1) ||
      ntrp > (match.ntrpMax ?? 4)
    ) {
      return "NTRP 조건이 맞지 않는 매치예요.";
    }
  }
  return null;
}
