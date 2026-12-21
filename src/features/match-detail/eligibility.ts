import type { MatchDetail, MyParticipation } from "@/apis/home.types";
import type { MatchCard, ParticipantStatus } from "@/apis/matches.types";
import type { PlayerProfile } from "@/apis/players.types";
import { ntrpValue } from "@/features/home/filter";

// 매치 상세 아래 버튼의 상태를 정합니다.
// 신청 조건 검사는 DB의 apply_to_match 함수와 같은 순서·기준입니다(성별 인원이 찼는지는 DB만 봅니다).

const ACTIVE: ParticipantStatus[] = ["PENDING", "PAYMENT_PENDING", "CONFIRMED"];

export type EligibilityViewer = Pick<
  PlayerProfile,
  "gender" | "ageGroup" | "ntrp"
>;

export type ApplyState =
  /** 내가 연 매치: 신청자 관리로 */
  | { kind: "HOST" }
  /** 이미 신청했거나 참가 중: 내 신청 현황으로 */
  | { kind: "JOINED"; status: ParticipantStatus }
  /** 모집 마감(마감 시각 지남, 정원 참, 모집중이 아님) */
  | { kind: "CLOSED" }
  /** 모집 조건이 맞지 않음(HOME-02-06) */
  | { kind: "INELIGIBLE"; reason: string }
  | { kind: "OPEN" };

/** 모집 조건이 맞지 않는 이유. 맞으면 null */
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

export function applyState(
  match: MatchDetail,
  participation: MyParticipation | null,
  viewer: EligibilityViewer | null,
  userId: string,
  now = Date.now(),
): ApplyState {
  if (match.hostId === userId) return { kind: "HOST" };
  if (participation && ACTIVE.includes(participation.status)) {
    return { kind: "JOINED", status: participation.status };
  }
  if (
    match.matchState !== "RECRUITING" ||
    new Date(match.recruitClosesAt).getTime() <= now ||
    new Date(match.startsAt).getTime() <= now ||
    match.activeCount >= match.capacity
  ) {
    return { kind: "CLOSED" };
  }
  // 제안으로 잡힌 매치는 자리가 남아도 신청을 받지 않습니다(apply_to_match와 같음).
  if (match.origin !== "HOST") {
    return {
      kind: "INELIGIBLE",
      reason: "공개 모집 매치에만 신청할 수 있어요.",
    };
  }
  const reason = ineligibleReason(match, viewer);
  return reason ? { kind: "INELIGIBLE", reason } : { kind: "OPEN" };
}
