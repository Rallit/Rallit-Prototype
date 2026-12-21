import type { CourtPlace } from "@/apis/courts.types";
import type { OpenMatchInput } from "@/apis/matchCreate.types";
import type { MatchCard } from "@/apis/matches.types";

// Supabase가 없을 때 매치 열기가 만드는 매치입니다. 새로고침하면 사라집니다.

/** 열린 매치 카드. 호스트만 확정된 모집 중 상태입니다. */
export function buildMockOpenedMatch(
  id: string,
  input: OpenMatchInput,
  court: CourtPlace | null,
  host: { id: string; nickname: string },
): MatchCard {
  const capacity =
    input.format === "DOUBLES" || input.format === "MIXED_DOUBLES" ? 4 : 2;
  return {
    id,
    hostId: host.id,
    hostNickname: host.nickname,
    matchType:
      input.format === "RALLY"
        ? "RALLY"
        : input.isRanking
          ? "RANKING"
          : "GENERAL",
    format: input.format,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    courtId: input.courtId,
    courtName: court?.name ?? "코트",
    courtDistrict: court?.district ?? "",
    courtNote: input.courtNote,
    feePerPerson: input.feePerPerson,
    capacity,
    ntrpMin: input.ntrpMin,
    ntrpMax: input.ntrpMax,
    confirmedCount: 1,
    activeCount: 1,
    matchState: "RECRUITING",
    hostGender: null,
    sameGenderOnly: input.sameGenderOnly,
    recruitMale: input.recruitMale,
    recruitFemale: input.recruitFemale,
    preferredAgeGroups: input.preferredAgeGroups,
    recruitClosesAt: input.startsAt,
    cancelReason: null,
    cancelReasonDetail: null,
    canceledAt: null,
    courtAddress: court?.address ?? null,
    courtLatitude: court?.latitude ?? null,
    courtLongitude: court?.longitude ?? null,
  };
}
