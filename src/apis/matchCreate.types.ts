// 매치 열기(HOME-03, HOME-04) 타입입니다. DB와의 변환은 matchCreate.ts에서 합니다.
import type { CourtPlace } from "./courts.types";
import type { MatchFormat } from "./matches.types";
import type { AgeGroup } from "./onboarding.types";

/**
 * 예약 캡처를 읽지 못한 이유
 * 예약 화면 아님, 취소된 예약, 여러 건 보임, 읽지 못함
 */
export type ReservationScanFailure =
  "NOT_RESERVATION" | "CANCELED" | "MULTIPLE" | "UNREADABLE";

/** 예약 캡처를 읽은 결과. 읽은 값만 채우고 못 읽은 값은 비워 둡니다. */
export type ReservationScanResult =
  | {
      status: "RECOGNIZED";
      court: CourtPlace | null;
      courtNumber: string;
      /** 서울 날짜 "2026-10-17" */
      date: string | null;
      startHour: number | null;
      endHour: number | null;
    }
  | { status: ReservationScanFailure };

/** 매치 열기 요청 값 */
export type OpenMatchInput = {
  /** 같은 요청을 다시 보내도 매치가 하나만 생기게 하는 요청 id */
  requestId: string;
  courtId: string;
  /** 예: "3번 코트" */
  courtNote: string | null;
  startsAt: string;
  endsAt: string;
  format: MatchFormat;
  isRanking: boolean;
  sameGenderOnly: boolean;
  /** 호스트를 뺀 모집 인원 */
  recruitMale: number;
  recruitFemale: number;
  ntrpMin: number;
  /** null이면 "4.0+"(상한 없음) */
  ntrpMax: number | null;
  /** 비어 있으면 상관없음 */
  preferredAgeGroups: AgeGroup[];
  feePerPerson: number;
};
