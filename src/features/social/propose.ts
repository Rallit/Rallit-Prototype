import type { MatchCard } from "@/apis/matches.types";
import type { Gender } from "@/apis/onboarding.types";
import {
  formatMatchDateTime,
  formatNtrpRange,
  formatTimeRange,
  formatWon,
  matchFormatLabels,
} from "@/features/player/format";
import {
  seoulDateTimeToIso,
  validateDraft,
  type DraftValidation,
  type ProposalDraft,
} from "@/features/proposal/form";
import type { ScanResult } from "./scan";

// 매치 제안(PLY-02-02, PLY-02-03) 화면의 계산입니다.
// 입력 상태와 기본 검사는 features/proposal/form.ts를 그대로 쓰고, 여기에는 이 화면에서 더한 규칙만 둡니다.

/** '새로 입력'에서 일시·코트를 어떻게 채울지: 예약 내역 스캔, 직접 입력하기 */
export type ProposalInputMethod = "SCAN" | "MANUAL";

/** 제안 응답 기한(경기 시작 1시간 전)이 남아 있어야 제안할 수 있습니다. */
const RESPOND_BEFORE_START_MS = 60 * 60 * 1000;

/** 받는 사람이 매치의 성별 조건(동성만, 성별 모집 인원)에 맞는지. DB도 보낼 때와 수락할 때 같은 검사를 합니다. */
function fitsGender(match: MatchCard, gender: Gender | null) {
  if (match.sameGenderOnly && gender !== match.hostGender) return false;
  if (match.recruitMale !== null || match.recruitFemale !== null) {
    const quota =
      gender === "MALE"
        ? (match.recruitMale ?? 0)
        : gender === "FEMALE"
          ? (match.recruitFemale ?? 0)
          : 0;
    if (quota === 0) return false;
  }
  return true;
}

/**
 * '내가 연 매치에서 고르기'에 보여 줄 매치: 자리가 남았고, 모집 마감 전이고,
 * 시작까지 1시간보다 많이 남았고, 받는 사람이 성별 조건에 맞는 것.
 * 모집 중이고 내가 호스트인지는 목록을 불러올 때 이미 가렸습니다. 같은 검사를 DB 함수도 합니다.
 */
export function proposableMatches(
  matches: MatchCard[],
  receiverGender: Gender | null,
  now = Date.now(),
) {
  return matches.filter(
    (match) =>
      match.activeCount < match.capacity &&
      new Date(match.recruitClosesAt).getTime() > now &&
      new Date(match.startsAt).getTime() > now + RESPOND_BEFORE_START_MS &&
      fitsGender(match, receiverGender),
  );
}

/** 매치 카드 글자. 예: "12.23 (토) 14시", ["혼합복식", "NTRP 2.0 이상"], "20,000원", "모집중 2/4" */
export function myMatchCardLabels(match: MatchCard) {
  return {
    dateLabel: formatMatchDateTime(match.startsAt),
    details: [
      matchFormatLabels[match.format],
      formatNtrpRange(match.ntrpMin, match.ntrpMax),
    ],
    priceLabel: formatWon(match.feePerPerson),
    recruitLabel: `모집중 ${match.activeCount}/${match.capacity}`,
  };
}

/**
 * 보내기 전 검사. '새로 입력'의 '예약 내역 스캔'은 예약 내역을 올려 일시·코트가 채워져야 보낼 수 있습니다.
 */
export function validateProposal(
  draft: ProposalDraft,
  method: ProposalInputMethod,
  scanned: boolean,
  receiverId: string,
  now: number,
): DraftValidation {
  if (draft.mode === "NEW_MATCH" && method === "SCAN" && !scanned) {
    return { ok: false, errors: {} };
  }
  return validateDraft(draft, receiverId, now);
}

/** 스캔 결과 한 줄. 예: "12.26 (토) 10시-12시" */
export function scanResultTimeLabel(result: ScanResult) {
  const startsAt = seoulDateTimeToIso(result.date, result.startTime);
  const endsAt = seoulDateTimeToIso(result.date, result.endTime);
  return `${formatMatchDateTime(startsAt).replace(/ \d+시.*$/, "")} ${formatTimeRange(startsAt, endsAt)}`;
}

/** 참가비 입력칸 글자. 입력 중에는 "10,000", 입력을 마치면 "10,000원" */
export function feeInputLabel(fee: string, editing: boolean) {
  if (fee === "") return "";
  const amount = Number(fee).toLocaleString("ko-KR");
  return editing ? amount : `${amount}원`;
}
