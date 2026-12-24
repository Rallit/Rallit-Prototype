import type { RefundAccount } from "@/apis/refunds.types";
import { Badge } from "@/design-system/Badge";
import { Divider } from "@/design-system/Divider";
import { TextButton } from "@/design-system/TextButton";
import { refundBankLabel } from "@/features/my/refund";
import { BankLogo } from "./BankLogo";

type RefundAccountCardProps = {
  /** 아직 넣지 않았으면 null */
  account: RefundAccount | null;
  onEdit: () => void;
};

// 환불 관리(MY-01-06)의 환불 계좌 카드.
// 계좌를 넣기 전 모양은 Figma에 없어, 같은 카드에 안내 한 줄과 [등록]을 둡니다.
export function RefundAccountCard({ account, onEdit }: RefundAccountCardProps) {
  return (
    <section
      aria-label="환불 계좌"
      className="flex items-center gap-small rounded-md bg-neutral-default p-inset-medium"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-small">
        <Badge variant="neutral">환불 계좌</Badge>
        {account ? (
          <div className="flex min-w-0 flex-col gap-micro px-inset-micro">
            <div className="typography-label-r-regular flex min-w-0 items-center gap-small text-fg-neutral-default">
              <span className="shrink-0">{account.accountNumber}</span>
              <Divider orientation="vertical" className="h-5!" />
              <span className="truncate">{account.holder}</span>
            </div>
            <div className="typography-label-r-regular flex items-center gap-small text-fg-neutral-secondary">
              <BankLogo />
              {refundBankLabel(account.bank)}
            </div>
          </div>
        ) : (
          <p className="typography-label-r-regular m-0 px-inset-micro break-keep text-fg-neutral-secondary">
            환불받을 계좌를 등록해 주세요
          </p>
        )}
      </div>
      <TextButton label={account ? "수정" : "등록"} onClick={onEdit} />
    </section>
  );
}
