import { supabase } from "@/lib/supabase";
import { mockMyRefunds } from "@/mocks/my";
import type { MyRefund, RefundAccount } from "./refunds.types";

// 화면은 이 파일의 함수만 부릅니다. 환불 관리(MY-01-06)와 계좌 수정(MY-01-07)이 씁니다.
// 결제를 붙이지 않아 진짜 환불과 계좌 저장이 없습니다. 결제를 붙이면 이 파일의 함수 안만 바꿉니다.

/**
 * 진행 중인 환불. 결제가 없으므로 실제 앱에서는 늘 비어 있습니다.
 * 카드가 있는 모양은 Supabase가 없을 때의 목 데이터로만 봅니다.
 */
export async function listMyRefunds(): Promise<MyRefund[]> {
  return supabase ? [] : mockMyRefunds();
}

// 환불 계좌(예금주, 은행, 계좌번호)는 개인정보라 이 변수에만 둡니다.
// DB, localStorage, sessionStorage, 주소, 콘솔에 남기지 않고, 새로고침하면 사라집니다.
let memory: { userId: string; account: RefundAccount } | null = null;

/** 계좌를 지웁니다. 로그아웃할 때도 부릅니다. */
export function clearMyRefundAccount() {
  memory = null;
}

// 로그아웃하거나 로그인한 사람이 바뀌면(다른 탭 포함) 바로 지웁니다.
supabase?.auth.onAuthStateChange((_event, session) => {
  if (memory && session?.user.id !== memory.userId) clearMyRefundAccount();
});

/** 이번에 앱을 연 뒤 입력한 환불 계좌. 없으면 null입니다. */
export async function getMyRefundAccount(
  userId: string,
): Promise<RefundAccount | null> {
  if (memory && memory.userId !== userId) clearMyRefundAccount();
  return memory?.account ?? null;
}

/** 환불 계좌를 메모리에만 담아 둡니다. */
export async function saveMyRefundAccount(
  userId: string,
  account: RefundAccount,
): Promise<void> {
  memory = { userId, account };
}
