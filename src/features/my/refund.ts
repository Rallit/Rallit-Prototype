import type { RefundAccount, RefundBank } from "@/apis/refunds.types";
import { daysSince } from "./format";

// 환불 관리(MY-01-06)와 계좌 수정(MY-01-07)의 글자, 선택지, 폼 검사입니다.

/** 은행 선택지. 순서는 Figma SelectionMenu(4592:47767)와 같습니다. */
export const refundBankOptions: { value: RefundBank; label: string }[] = [
  { value: "KOOKMIN", label: "국민은행" },
  { value: "NONGHYUP", label: "농협은행" },
  { value: "SHINHAN", label: "신한은행" },
  { value: "KAKAO", label: "카카오뱅크" },
  { value: "IBK", label: "기업은행" },
  { value: "WOORI", label: "우리은행" },
];

export function refundBankLabel(bank: RefundBank) {
  return refundBankOptions.find((option) => option.value === bank)?.label ?? "";
}

/** 환불이 시작된 지 며칠 됐는지: "D+1" */
export function refundElapsedLabel(requestedAt: string) {
  return `D+${Math.max(daysSince(requestedAt), 0)}`;
}

export type RefundAccountDraft = {
  holder: string;
  bank: RefundBank | null;
  accountNumber: string;
};

const ACCOUNT_NUMBER_MAX_LENGTH = 16;

/** 붙여 넣은 "123-456"에서도 숫자만 남깁니다. */
export function toAccountNumber(value: string) {
  return value.replace(/\D/g, "").slice(0, ACCOUNT_NUMBER_MAX_LENGTH);
}

/** 저장할 계좌. 세 칸을 다 채우지 않았으면 null */
export function toRefundAccount(
  draft: RefundAccountDraft,
): RefundAccount | null {
  const holder = draft.holder.trim();
  if (!holder || !draft.bank || !draft.accountNumber) return null;
  return { holder, bank: draft.bank, accountNumber: draft.accountNumber };
}
