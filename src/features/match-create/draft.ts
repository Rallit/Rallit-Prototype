import type { CourtPlace } from "@/apis/courts.types";
import type { OpenMatchInput } from "@/apis/matchCreate.types";
import type { MatchFormat } from "@/apis/matches.types";
import type { AgeGroup } from "@/apis/onboarding.types";
import { NTRP_MAX, parseFeeInput } from "./options";
import { seoulDateTimeIso } from "./schedule";

// 매치 열기 두 화면(코트 정보, 매치 정보)의 입력값입니다.
// 새로고침해도 남도록 sessionStorage에 두고, 매치를 열거나 [나가기]를 누르면 지웁니다.
// 같은 탭에서 다른 계정으로 로그인하면 앞 사람의 입력값을 쓰지 않습니다.
// 예약 캡처 사진은 저장하지 않습니다. 사진에서 읽은 값만 입력 칸에 남습니다.

export type CourtInputMode = "SCAN" | "DIRECT";

/** HOME-03 코트 정보 */
export type CourtStepDraft = {
  /** 예약 내역 스캔, 직접 입력하기. 고르기 전에는 null */
  mode: CourtInputMode | null;
  /** 예약 캡처를 한 번이라도 분석했는지. 분석한 뒤에는 스캔 모드에서도 입력 칸을 보여 줍니다. */
  scanned: boolean;
  court: CourtPlace | null;
  /** 코트 번호 입력 글자 */
  courtNumber: string;
  /** 서울 날짜 "2026-10-17" */
  date: string | null;
  startHour: number | null;
  endHour: number | null;
};

/** HOME-04 매치 정보 */
export type InfoStepDraft = {
  format: MatchFormat | null;
  isRanking: boolean;
  sameGenderOnly: boolean;
  /** 호스트를 뺀 모집 인원 */
  recruitMale: number;
  recruitFemale: number;
  /** 권장 NTRP [최소, 최대]. 최대 4.0은 "4.0+". null이면 아직 손대지 않아 기본값을 씁니다. */
  ntrpRange: [number, number] | null;
  ageGroups: AgeGroup[];
  /** 선호 나이대: 상관없음 */
  anyAge: boolean;
  /** 참가비 입력 글자. 예: "10,000" */
  fee: string;
};

export type MatchCreateDraft = {
  /** 입력한 사용자 id */
  ownerId: string | null;
  /** 같은 매치를 두 번 열지 않도록 서버에 함께 보내는 요청 id */
  requestId: string;
  court: CourtStepDraft;
  info: InfoStepDraft;
};

const STORAGE_KEY = "rallit:match-create-draft";

const COURT_NOTE_MAX_LENGTH = 20;

export function createDraft(ownerId: string | null): MatchCreateDraft {
  return {
    ownerId,
    requestId: crypto.randomUUID(),
    court: {
      mode: null,
      scanned: false,
      court: null,
      courtNumber: "",
      date: null,
      startHour: null,
      endHour: null,
    },
    info: {
      format: null,
      isRanking: false,
      sameGenderOnly: false,
      recruitMale: 0,
      recruitFemale: 0,
      ntrpRange: null,
      ageGroups: [],
      anyAge: false,
      fee: "",
    },
  };
}

/**
 * 매치 열기 주소에서 매치 유형을 미리 고르는 쿼리 이름.
 * 랭킹 매치 상대 찾기 화면의 [랭킹 매치 직접 열기]가 /matches/new?matchType=RANKING 으로 보냅니다.
 */
export const MATCH_TYPE_QUERY = "matchType";

/** 매치 유형 쿼리를 이미 적용한 방문인지 history state에 남기는 값 */
export const MATCH_TYPE_HANDLED_STATE = { matchTypeHandled: true };

export function isMatchTypeHandled(state: unknown) {
  return (
    typeof state === "object" &&
    state !== null &&
    "matchTypeHandled" in state &&
    state.matchTypeHandled === true
  );
}

/** 쿼리가 RANKING이면 매치 정보의 랭킹 매치를 미리 고릅니다. 랠리는 랭킹 매치가 될 수 없어 형식을 비웁니다. */
function applyEntryMatchType(
  draft: MatchCreateDraft,
  matchType: string | null,
): MatchCreateDraft {
  if (matchType !== "RANKING") return draft;
  const format = draft.info.format === "RALLY" ? null : draft.info.format;
  return { ...draft, info: { ...draft.info, format, isRanking: true } };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** 저장해 둔 입력값. 없거나 읽을 수 없거나 다른 사용자의 것이면 null */
export function loadDraft(ownerId: string | null): MatchCreateDraft | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      !isObject(parsed) ||
      parsed.ownerId !== ownerId ||
      typeof parsed.requestId !== "string" ||
      !isObject(parsed.court) ||
      !isObject(parsed.info)
    ) {
      return null;
    }
    const empty = createDraft(ownerId);
    return {
      ownerId,
      requestId: parsed.requestId,
      court: { ...empty.court, ...(parsed.court as Partial<CourtStepDraft>) },
      info: { ...empty.info, ...(parsed.info as Partial<InfoStepDraft>) },
    };
  } catch {
    return null;
  }
}

/**
 * 코트 정보 화면에 들어올 때 쓸 입력값.
 * 코트 정보를 하나도 적지 않은 입력값은 남길 것이 없어 새로 시작합니다(쿼리로 미리 고른 유형이 다음 방문에 남지 않게).
 * 매치 유형 쿼리는 이 방문에서 아직 적용하지 않았거나, 새로 시작할 때 적용합니다.
 * 매치 정보에서 돌아온 경우에는 이미 적용했으므로 사용자가 바꾼 유형을 덮어쓰지 않습니다.
 */
export function startDraft(
  ownerId: string | null,
  matchType: string | null,
  matchTypeHandled: boolean,
): MatchCreateDraft {
  const saved = loadDraft(ownerId);
  const kept = saved && hasCourtInput(saved.court) ? saved : null;
  if (kept && matchTypeHandled) return kept;
  return applyEntryMatchType(kept ?? createDraft(ownerId), matchType);
}

export function saveDraft(draft: MatchCreateDraft) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // 저장 공간을 쓸 수 없으면(사생활 보호 모드 등) 새로고침 때만 입력이 사라집니다.
  }
}

export function clearDraft() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // 지울 수 없으면 그대로 둡니다.
  }
}

const OPENED_FROM_KEY = "rallit:match-create-opened-from";

/**
 * 매치를 연 코트 정보 화면의 기록(history 항목 key)을 남깁니다.
 * 매치를 연 뒤 뒤로 가기로 그 화면에 돌아오면 빈 입력 화면 대신 나가게 합니다.
 * 주소로 바로 들어온 화면(key가 "default")은 다음 방문과 구분할 수 없어 남기지 않습니다.
 */
export function markOpenedFrom(createEntryKey: string | null) {
  if (!createEntryKey || createEntryKey === "default") return;
  try {
    window.sessionStorage.setItem(OPENED_FROM_KEY, createEntryKey);
  } catch {
    // 남길 수 없으면 돌아왔을 때 빈 입력 화면이 보입니다.
  }
}

/** 이 코트 정보 화면 기록에서 이미 매치를 열었는지 */
export function wasOpenedFrom(createEntryKey: string) {
  if (createEntryKey === "default") return false;
  try {
    return window.sessionStorage.getItem(OPENED_FROM_KEY) === createEntryKey;
  } catch {
    return false;
  }
}

/** 코트 정보에 입력한 것이 있는지(뒤로 가기를 누르면 나가기 확인 모달을 띄울지) */
export function hasCourtInput(court: CourtStepDraft) {
  return (
    court.mode !== null ||
    court.scanned ||
    court.court !== null ||
    court.courtNumber.trim() !== "" ||
    court.date !== null ||
    court.startHour !== null ||
    court.endHour !== null
  );
}

/** 코트 정보의 필수 칸(코트, 날짜, 시작, 끝)이 모두 찼는지. 코트 번호는 고르지 않아도 됩니다. */
export function isCourtStepComplete(court: CourtStepDraft) {
  return (
    court.court !== null &&
    court.date !== null &&
    court.startHour !== null &&
    court.endHour !== null &&
    court.endHour > court.startHour
  );
}

/** 코트 번호 입력 글자 -> court_note. 숫자만 적으면 "3번 코트"로 저장합니다. */
export function toCourtNote(courtNumber: string) {
  const text = courtNumber.trim();
  if (!text) return null;
  const note = /^\d+$/.test(text) ? `${Number(text)}번 코트` : text;
  return note.slice(0, COURT_NOTE_MAX_LENGTH);
}

/** 코트 번호 칸에는 20자까지 적을 수 있습니다. */
export function limitCourtNumber(text: string) {
  return text.slice(0, COURT_NOTE_MAX_LENGTH);
}

/** 매치 열기 요청 값. 필수 값이 비어 있으면 null */
export function toOpenMatchInput(
  draft: MatchCreateDraft,
  ntrpRange: [number, number],
): OpenMatchInput | null {
  const { court, info } = draft;
  if (
    !isCourtStepComplete(court) ||
    !court.court ||
    court.date === null ||
    court.startHour === null ||
    court.endHour === null ||
    !info.format
  ) {
    return null;
  }
  const [ntrpMin, ntrpMax] = ntrpRange;
  return {
    requestId: draft.requestId,
    courtId: court.court.id,
    courtNote: toCourtNote(court.courtNumber),
    startsAt: seoulDateTimeIso(court.date, court.startHour),
    endsAt: seoulDateTimeIso(court.date, court.endHour),
    format: info.format,
    isRanking: info.format !== "RALLY" && info.isRanking,
    sameGenderOnly: info.sameGenderOnly,
    recruitMale: info.recruitMale,
    recruitFemale: info.recruitFemale,
    ntrpMin,
    ntrpMax: ntrpMax >= NTRP_MAX ? null : ntrpMax,
    preferredAgeGroups: info.anyAge ? [] : info.ageGroups,
    feePerPerson: parseFeeInput(info.fee),
  };
}
