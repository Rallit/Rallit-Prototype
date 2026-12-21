import { ActionButton } from "@/design-system/ActionButton";
import { PRICE_NOTE } from "@/features/match-detail/policy";
import { formatWon } from "@/features/player/format";

type ApplyBarProps = {
  fee: number;
  label: string;
  disabled?: boolean;
  onClick?: () => void;
};

// 매치 상세 아래에 붙는 영역: 1인 참가비와 신청(또는 관리·현황) 버튼입니다.
export function ApplyBar({ fee, label, disabled, onClick }: ApplyBarProps) {
  return (
    <div className="box-border flex items-center gap-large border-x-0 border-t border-b-0 border-solid border-stroke-neutral-default p-inset-large">
      <div className="flex w-[113px] shrink-0 flex-col gap-micro">
        <p className="typography-heading-bold m-0 text-fg-neutral-default">
          {formatWon(fee)}
        </p>
        <p className="typography-caption-r-medium m-0 text-fg-neutral-tertiary">
          {PRICE_NOTE}
        </p>
      </div>
      <ActionButton
        size="M"
        disabled={disabled}
        onClick={onClick}
        className="min-w-0 flex-1"
      >
        {label}
      </ActionButton>
    </div>
  );
}
