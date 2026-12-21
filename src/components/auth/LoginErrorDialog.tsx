import { useEffect, useId, useRef } from "react";
import { ActionButton } from "@/design-system/ActionButton";
import {
  LOGIN_ERROR_COPY,
  type LoginErrorKind,
} from "@/features/auth/callback";

type LoginErrorDialogProps = {
  kind: LoginErrorKind | null;
  onConfirm: () => void;
};

// ONB-01-03 소셜 로그인 실패 다이얼로그입니다.
// 디자인 시스템 Dialog는 버튼이 두 개라, 같은 모양에 [확인] 버튼 하나만 둔 다이얼로그를 따로 만듭니다.
export function LoginErrorDialog({ kind, onConfirm }: LoginErrorDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const open = kind !== null;
  const copy = kind ? LOGIN_ERROR_COPY[kind] : null;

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
        event.preventDefault();
        onConfirm();
      }}
      className="fixed inset-0 m-0 box-border h-dvh max-h-none w-full max-w-none place-items-center overflow-hidden border-0 bg-transparent p-0 open:grid backdrop:bg-transparent"
    >
      <div
        aria-hidden="true"
        onClick={onConfirm}
        className="absolute inset-0 bg-layer-overlay"
      />
      {copy && (
        <div className="relative box-border w-[312px] max-w-[calc(100%-64px)] overflow-hidden rounded-lg bg-neutral-default text-fg-neutral-default">
          <div className="flex flex-col gap-small px-inset-extra-large pt-inset-extra-large">
            <h2
              id={titleId}
              className="typography-heading-bold m-0 break-keep text-fg-neutral-default"
            >
              {copy.title}
            </h2>
            <p
              id={descriptionId}
              className="typography-body-regular m-0 break-keep whitespace-pre-line text-fg-neutral-secondary"
            >
              {copy.description}
            </p>
          </div>
          <div className="flex justify-end p-inset-large">
            <ActionButton variant="secondary" onClick={onConfirm} autoFocus>
              확인
            </ActionButton>
          </div>
        </div>
      )}
    </dialog>
  );
}
