import type { MatchFormat } from "@/apis/matches.types";
import type { SendProposalInput } from "@/apis/proposals.types";

// 경기 제안 시트의 입력 상태와 검사입니다.
// 시각은 서울 시간으로 고르고, 보낼 때 ISO 문자열로 바꿉니다.

export type ProposalMode = "EXISTING_MATCH" | "NEW_MATCH";

export type ProposalDraft = {
  mode: ProposalMode;
  /** 내가 연 매치에서 고르기 */
  matchId: string | null;
  /** 서울 날짜 "2026-12-01" */
  date: string;
  /** "10:00" */
  startTime: string;
  endTime: string;
  courtId: string | null;
  format: MatchFormat;
  /** 숫자만 담습니다. 예: "10000" */
  fee: string;
  message: string;
  isRanking: boolean;
};

/** 한 줄 메시지 추천 문구 */
export const RECOMMENDED_MESSAGES = [
  "캔볼 포함입니다",
  "가볍게 한 게임 해요",
  "실력이 비슷해서 제안해요",
  "랭킹전 한 판 어때요?",
  "시간 맞으면 같이 쳐요",
] as const;

export const MESSAGE_MAX_LENGTH = 50;
export const FEE_MAX = 100_000;
/** 날짜는 오늘부터 2주 안에서 고릅니다. */
export const PROPOSAL_DAYS = 14;

// 시작·종료 시각은 정각만 고릅니다(12-18 회의, 매치 열기와 같음).
const STEP_MINUTES = 60;
const FIRST_START = 6 * 60;
const LAST_START = 22 * 60;
const LAST_END = 23 * 60;
const MAX_DURATION = 6 * 60;
const DEFAULT_DURATION = 2 * 60;

function toMinutes(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

function toTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function range(from: number, to: number) {
  const values: string[] = [];
  for (let minutes = from; minutes <= to; minutes += STEP_MINUTES) {
    values.push(toTime(minutes));
  }
  return values;
}

/** 시작 시각 선택지 06:00 ~ 22:00 (1시간 단위) */
export const startTimeOptions = range(FIRST_START, LAST_START);

/** 끝나는 시각 선택지: 시작 1시간 뒤부터 최대 6시간 (23:00까지) */
export function endTimeOptions(startTime: string) {
  const start = toMinutes(startTime);
  return range(start + STEP_MINUTES, Math.min(start + MAX_DURATION, LAST_END));
}

/** 시작 시각을 바꾸면 끝나는 시각을 범위 안으로 맞춥니다(기본 2시간). */
export function adjustEndTime(startTime: string, endTime: string) {
  const options = endTimeOptions(startTime);
  if (options.includes(endTime)) return endTime;
  const preferred = toTime(
    Math.min(toMinutes(startTime) + DEFAULT_DURATION, LAST_END),
  );
  return options.includes(preferred) ? preferred : options[0];
}

/** "10:00" -> "10:00 부터" 같은 표시용 */
export function timeLabel(time: string, suffix: "부터" | "까지") {
  return `${time} ${suffix}`;
}

/** 서울 날짜와 시각 -> ISO 문자열 (한국은 서머타임이 없어 +09:00 고정) */
export function seoulDateTimeToIso(date: string, time: string) {
  return new Date(`${date}T${time}:00+09:00`).toISOString();
}

/** "10000" -> "10,000" */
export function formatFeeInput(fee: string) {
  return fee === "" ? "" : Number(fee).toLocaleString("ko-KR");
}

/** 입력에서 숫자만 남깁니다. */
export function parseFeeInput(value: string) {
  return value
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "")
    .slice(0, 6);
}

export function initialDraft(options: {
  date: string;
  isRanking: boolean;
}): ProposalDraft {
  return {
    mode: "NEW_MATCH",
    matchId: null,
    date: options.date,
    startTime: "10:00",
    endTime: "12:00",
    courtId: null,
    format: "SINGLES",
    fee: "",
    message: "",
    isRanking: options.isRanking,
  };
}

export type DraftErrors = {
  time?: string;
  court?: string;
  fee?: string;
  match?: string;
};

export type DraftValidation =
  { ok: true; input: SendProposalInput } | { ok: false; errors: DraftErrors };

/**
 * 보내기 전에 화면에서 먼저 검사합니다. 같은 검사를 DB 함수도 합니다.
 * 응답 기한(제안 후 24시간과 경기 시작 1시간 전 중 이른 시각)이 지금보다 뒤여야 하므로
 * 경기 시작은 지금부터 1시간보다 뒤여야 합니다.
 */
export function validateDraft(
  draft: ProposalDraft,
  receiverId: string,
  now: number,
): DraftValidation {
  const message = draft.message.trim() || undefined;

  if (draft.mode === "EXISTING_MATCH") {
    if (!draft.matchId) {
      return { ok: false, errors: { match: "제안할 매치를 골라 주세요" } };
    }
    return {
      ok: true,
      input: {
        mode: "EXISTING_MATCH",
        receiverId,
        matchId: draft.matchId,
        message,
      },
    };
  }

  const errors: DraftErrors = {};
  const startsAt = seoulDateTimeToIso(draft.date, draft.startTime);
  const endsAt = seoulDateTimeToIso(draft.date, draft.endTime);
  if (new Date(startsAt).getTime() <= now + 60 * 60 * 1000) {
    errors.time =
      "경기 시작 1시간 전까지 응답할 수 있어야 해요. 더 늦은 시각을 골라 주세요";
  } else if (endsAt <= startsAt) {
    errors.time = "끝나는 시각은 시작 시각보다 뒤여야 해요";
  }
  if (!draft.courtId) errors.court = "코트를 골라 주세요";
  const fee = Number(draft.fee);
  if (draft.fee === "" || fee > FEE_MAX) {
    errors.fee = "참가비는 0원에서 100,000원 사이로 적어 주세요";
  }
  if (Object.keys(errors).length > 0 || !draft.courtId) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    input: {
      mode: "NEW_MATCH",
      receiverId,
      startsAt,
      endsAt,
      courtId: draft.courtId,
      format: draft.format,
      feePerPerson: fee,
      isRanking: draft.format !== "RALLY" && draft.isRanking,
      message,
    },
  };
}
