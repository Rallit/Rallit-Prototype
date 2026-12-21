import { supabase } from "@/lib/supabase";
import { mockAuthUser } from "@/mocks/authUser";
import { buildMockOpenedMatch } from "@/mocks/matchCreate";
import { fakeScanOutcome, hashText } from "@/features/match-create/scan";
import { addDays, seoulDateKey } from "@/features/match-create/schedule";
import { listCourtPlaces } from "./courts";
import { getMatchCard } from "./matches";
import type { MatchCard } from "./matches.types";
import type {
  OpenMatchInput,
  ReservationScanResult,
} from "./matchCreate.types";

// 매치 열기(HOME-03, HOME-04)를 읽고 씁니다.
// 예약 캡처 인식은 흉내만 냅니다. 사진은 서버로 보내거나 저장하지 않습니다.
// Supabase가 연결되지 않았으면 목 데이터로 동작하고, 새로고침하면 연 매치가 사라집니다.

/** 인식하는 척 기다리는 시간 */
const SCAN_DELAY_MS = 1800;

/** 매치 열기 요청을 이 시간 안에 답을 받지 못하면 결과를 알 수 없는 것으로 봅니다. */
const OPEN_MATCH_TIMEOUT_MS = 15_000;

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

/**
 * 예약 캡처 인식(흉내). 파일 이름에 든 낱말로 결과를 정합니다(features/match-create/scan.ts).
 * 인식에 성공하면 코트 목록에서 코트 하나, 코트 번호, 3일 뒤 19시~21시를 채웁니다.
 */
export async function recognizeReservation(
  file: File,
): Promise<ReservationScanResult> {
  const outcome = fakeScanOutcome(file.name, file.type);
  if (outcome !== "RECOGNIZED" && outcome !== "PARTIAL") {
    await wait(SCAN_DELAY_MS);
    return { status: outcome };
  }

  const [courts] = await Promise.all([listCourtPlaces(), wait(SCAN_DELAY_MS)]);
  const hash = hashText(file.name);
  const located = courts.filter((court) => court.address !== null);
  const pool = located.length > 0 ? located : courts;
  return {
    status: "RECOGNIZED",
    court: pool.length > 0 ? pool[hash % pool.length] : null,
    courtNumber: String((hash % 6) + 1),
    date: addDays(seoulDateKey(), 3),
    startHour: outcome === "PARTIAL" ? null : 19,
    endHour: 21,
  };
}

const mockOpenedByRequest = new Map<string, MatchCard>();

/** 매치를 열고 매치 id를 돌려줍니다. 같은 requestId로 다시 부르면 이미 연 매치 id를 돌려줍니다. */
export async function openMatch(input: OpenMatchInput): Promise<string> {
  if (!supabase) {
    const existing = mockOpenedByRequest.get(input.requestId);
    if (existing) return existing.id;
    const courts = await listCourtPlaces();
    const match = buildMockOpenedMatch(
      `mock-opened-${mockOpenedByRequest.size + 1}`,
      input,
      courts.find((court) => court.id === input.courtId) ?? null,
      { id: mockAuthUser.id, nickname: mockAuthUser.nickname },
    );
    mockOpenedByRequest.set(input.requestId, match);
    return match.id;
  }

  const { data, error } = await supabase
    .rpc("open_match", {
      p_request_id: input.requestId,
      p_court_id: input.courtId,
      p_court_note: input.courtNote,
      p_starts_at: input.startsAt,
      p_ends_at: input.endsAt,
      p_format: input.format,
      p_is_ranking: input.isRanking,
      p_same_gender_only: input.sameGenderOnly,
      p_recruit_male: input.recruitMale,
      p_recruit_female: input.recruitFemale,
      p_ntrp_min: input.ntrpMin,
      p_ntrp_max: input.ntrpMax,
      p_preferred_age_groups: input.preferredAgeGroups,
      p_fee_per_person: input.feePerPerson,
    })
    .abortSignal(AbortSignal.timeout(OPEN_MATCH_TIMEOUT_MS));
  if (error) throw error;
  return data as string;
}

/**
 * 매치 열기 오류가 "결과를 알 수 없음"인지.
 * 서버가 오류 코드를 돌려줬으면 매치가 만들어지지 않은 것이고,
 * 연결이 끊기거나 시간이 지나 코드가 없으면 매치가 이미 만들어졌을 수 있습니다.
 */
export function isOpenMatchOutcomeUnknown(error: unknown) {
  if (typeof error !== "object" || error === null) return true;
  const code = "code" in error ? error.code : undefined;
  return typeof code !== "string" || code.length === 0;
}

/** 방금 연 매치(완료 화면의 요약) */
export async function getOpenedMatch(
  matchId: string,
): Promise<MatchCard | null> {
  if (!supabase) {
    const opened = [...mockOpenedByRequest.values()].find(
      (match) => match.id === matchId,
    );
    return opened ?? getMatchCard(matchId);
  }
  return getMatchCard(matchId);
}
