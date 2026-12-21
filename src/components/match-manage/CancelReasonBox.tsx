import warningIcon from "../../../assets/icons/warning-round.svg";

type CancelReasonBoxProps = {
  /** "인원 부족", 기타는 입력한 내용 */
  reason: string;
  /** "11.13 18:00 취소한 매치예요" */
  canceledLabel: string | null;
};

// 취소된 내가 연 매치(MCH-02-08)의 회색 '취소 사유' 상자입니다.
export function CancelReasonBox({
  reason,
  canceledLabel,
}: CancelReasonBoxProps) {
  return (
    <section
      aria-label="취소 사유"
      className="flex flex-col gap-micro rounded-md bg-neutral-weak px-inset-large py-inset-medium"
    >
      <div className="flex items-center justify-between gap-small">
        <span className="typography-caption-r-medium shrink-0 text-fg-neutral-tertiary">
          취소 사유
        </span>
        {canceledLabel && (
          <span className="typography-caption-r-regular flex min-w-0 items-center gap-micro text-fg-accent-assistive">
            <img src={warningIcon} alt="" className="block shrink-0" />
            <span className="truncate">{canceledLabel}</span>
          </span>
        )}
      </div>
      <p className="typography-body-regular m-0 break-keep whitespace-pre-line text-fg-neutral-secondary">
        {reason}
      </p>
    </section>
  );
}
