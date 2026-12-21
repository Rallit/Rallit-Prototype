import { useEffect, useId, useRef } from "react";
import { ActionButton } from "@/design-system/ActionButton";

// 매치 열기의 확인 모달(HOME-03-10 나가기 확인, HOME-04-02 등록 여부 확인 불가)입니다.
// 디자인 시스템 Dialog와 같은 모양이고, Figma처럼 오른쪽 버튼을 연두 글자(secondary)로 그립니다.

type ChoiceDialogProps = {
  open: boolean;
  title: string;
  description: string;
  cancelLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ChoiceDialog({
  open,
  title,
  description,
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
}: ChoiceDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        // React는 cancel 이벤트를 부모 컴포넌트로 올려 보내므로 여기서 멈춥니다.
        event.preventDefault();
        event.stopPropagation();
        onCancel();
      }}
      className="fixed inset-0 m-0 box-border h-dvh max-h-none w-full max-w-none place-items-center overflow-hidden border-0 bg-transparent p-0 open:grid backdrop:bg-transparent"
    >
      <div
        aria-hidden="true"
        onClick={onCancel}
        className="absolute inset-0 bg-layer-overlay"
      />
      <div className="relative box-border w-[312px] max-w-[calc(100%-64px)] overflow-hidden rounded-lg bg-neutral-default text-fg-neutral-default">
        <div className="flex flex-col gap-small px-inset-extra-large pt-inset-extra-large">
          <h2 id={titleId} className="typography-heading-bold m-0 break-keep">
            {title}
          </h2>
          <p
            id={descriptionId}
            className="typography-body-regular m-0 break-keep text-fg-neutral-secondary"
          >
            {description}
          </p>
        </div>
        <div className="flex gap-small p-inset-large">
          <ActionButton
            variant="tertiary"
            size="M"
            onClick={onCancel}
            className="flex-1"
          >
            {cancelLabel}
          </ActionButton>
          <ActionButton
            variant="secondary"
            onClick={onConfirm}
            className="flex-1"
          >
            {confirmLabel}
          </ActionButton>
        </div>
      </div>
    </dialog>
  );
}
