import type { MatchCard } from "./matches.types";

// 환불 관리(MY-01-06)와 계좌 수정(MY-01-07)의 타입입니다.

/** 환불이 진행 중인 매치 한 건 */
export type MyRefund = {
  match: MatchCard;
  /** 환불이 시작된 시각. "D+1"은 이 날짜부터 센 날 수입니다. */
  requestedAt: string;
};

export type RefundBank =
  "KOOKMIN" | "NONGHYUP" | "SHINHAN" | "KAKAO" | "IBK" | "WOORI";

/** 환불받을 계좌. 어디에도 저장하지 않습니다(apis/refunds.ts). */
export type RefundAccount = {
  /** 예금주 */
  holder: string;
  bank: RefundBank;
  /** 숫자만 */
  accountNumber: string;
};
