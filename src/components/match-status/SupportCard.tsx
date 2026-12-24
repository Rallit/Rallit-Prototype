import { ActionButton } from "@/design-system/ActionButton";

type SupportCardProps = {
  onContact: () => void;
};

// 참가 확정(MCH-03-05)의 '경기 당일, 문제가 생겼나요?' 줄과 [문의하기] 버튼입니다.
export function SupportCard({ onContact }: SupportCardProps) {
  return (
    <section
      aria-label="고객센터 문의"
      className="flex items-center justify-between gap-medium py-inset-medium"
    >
      <div className="flex min-w-0 flex-col gap-micro">
        <p className="typography-label-l-medium m-0 text-fg-neutral-default">
          경기 당일, 문제가 생겼나요?
        </p>
        <p className="typography-label-r-regular m-0 break-keep text-fg-neutral-secondary">
          지각, 노쇼, 코트 문제는 고객센터에 알려주세요
        </p>
      </div>
      <ActionButton
        variant="tertiary"
        size="S"
        className="shrink-0"
        onClick={onContact}
      >
        문의하기
      </ActionButton>
    </section>
  );
}
