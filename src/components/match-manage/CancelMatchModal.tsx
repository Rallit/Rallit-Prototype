import { useEffect, useId, useRef, useState } from "react";
import type { CancelReason } from "@/apis/matches.types";
import { ActionButton } from "@/design-system/ActionButton";
import { Select } from "@/design-system/Select";
import {
  CANCEL_DETAIL_MAX,
  canSubmitCancel,
  cancelReasonLabel,
  cancelReasonOptions,
} from "@/features/match-manage/cancel";

type CancelMatchModalProps = {
  /** 처음 고를 사유. 인원 미달에서 [매치 취소]를 고르면 '인원 부족' */
  initialReason?: CancelReason | null;
  busy: boolean;
  /** 취소에 실패했을 때 모달 안에 보여 줄 문구. 모달이 화면을 덮어 토스트가 보이지 않기 때문입니다. */
  error?: string | null;
  onClose: () => void;
  onSubmit: (reason: CancelReason, detail: string) => void;
};

// 매치 취소 모달(MCH-02-07). 사유를 고르고, 기타면 100자까지 직접 씁니다.
// 화면에 붙어 있는 동안 열려 있습니다. 닫으려면 부모가 이 컴포넌트를 빼면 됩니다.
export function CancelMatchModal({
  initialReason = null,
  busy,
  error = null,
  onClose,
  onSubmit,
}: CancelMatchModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const titleId = useId();
  const menuId = useId();
  const labelId = useId();
  const triggerId = useId();
  const detailHintId = useId();
  const [reason, setReason] = useState<CancelReason | null>(initialReason);
  const [detail, setDetail] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  function choose(value: CancelReason) {
    setReason(value);
    setMenuOpen(false);
    // 기타를 고르면 바로 쓸 수 있게 입력 칸으로 옮겨 갑니다.
    if (value === "OTHER")
      requestAnimationFrame(() => textareaRef.current?.focus());
  }

  const canSubmit = canSubmitCancel(reason, detail) && !busy;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (menuOpen) setMenuOpen(false);
        else if (!busy) onClose();
      }}
      className="fixed inset-0 m-0 box-border h-dvh max-h-none w-full max-w-none place-items-center overflow-hidden border-0 bg-transparent p-0 open:grid backdrop:bg-transparent"
    >
      <div
        aria-hidden="true"
        onClick={() => {
          if (!busy) onClose();
        }}
        className="absolute inset-0 bg-layer-overlay"
      />
      <div className="relative box-border flex w-[343px] max-w-[calc(100%-32px)] flex-col rounded-lg bg-neutral-default text-fg-neutral-default">
        <div className="flex h-16 items-center px-inset-large">
          <h2 id={titleId} className="typography-heading-bold m-0">
            매치 취소
          </h2>
        </div>
        <div className="flex flex-col gap-large px-inset-large">
          <div className="flex flex-col gap-medium">
            <span
              id={labelId}
              className="typography-label-r-medium text-fg-neutral-default"
            >
              취소 사유
            </span>
            <div
              className="relative"
              onBlur={(event) => {
                if (
                  !event.currentTarget.contains(
                    event.relatedTarget as Node | null,
                  )
                )
                  setMenuOpen(false);
              }}
            >
              <Select
                id={triggerId}
                value={cancelReasonLabel(reason)}
                aria-labelledby={`${labelId} ${triggerId}`}
                aria-haspopup="listbox"
                aria-expanded={menuOpen}
                aria-controls={menuOpen ? menuId : undefined}
                disabled={busy}
                onClick={() => setMenuOpen((open) => !open)}
              />
              {menuOpen && (
                <ul
                  id={menuId}
                  role="listbox"
                  aria-label="취소 사유"
                  className="absolute inset-x-0 top-full z-10 m-0 mt-unit-4 box-border flex list-none flex-col rounded-md bg-neutral-default p-inset-micro shadow-toast"
                >
                  {cancelReasonOptions.map((option) => (
                    <li key={option.value} role="none">
                      <button
                        type="button"
                        role="option"
                        aria-selected={reason === option.value}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => choose(option.value)}
                        className="typography-label-r-regular box-border flex h-10 w-full cursor-pointer appearance-none items-center rounded-sm border-0 bg-neutral-default state-overlay px-inset-medium text-start text-fg-neutral-secondary hover:state-overlay-hover active:state-overlay-pressed"
                      >
                        {option.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {reason === "OTHER" && (
              <div className="flex flex-col gap-small">
                <textarea
                  ref={textareaRef}
                  value={detail}
                  maxLength={CANCEL_DETAIL_MAX}
                  disabled={busy}
                  aria-label="취소 사유 직접 입력"
                  aria-describedby={detailHintId}
                  placeholder="텍스트를 입력하세요"
                  onChange={(event) => setDetail(event.target.value)}
                  className="typography-label-r-regular box-border min-h-[100px] w-full resize-none rounded-sm border border-solid border-stroke-neutral-default bg-neutral-default p-inset-medium text-fg-neutral-default outline-none placeholder:text-fg-neutral-tertiary focus:border-stroke-brand-focus"
                />
                <div
                  id={detailHintId}
                  className="typography-caption-r-regular flex items-center justify-between"
                >
                  <span className="text-fg-neutral-secondary">
                    사유를 입력해주세요.
                  </span>
                  <span className="text-fg-neutral-tertiary">
                    {detail.length}/{CANCEL_DETAIL_MAX}
                  </span>
                </div>
              </div>
            )}
          </div>
          <p className="typography-label-r-regular m-0 rounded-sm bg-system-error p-inset-medium text-fg-accent-assistive">
            한 번 취소한 매치는 복구할 수 없고,
            <br />
            확정된 참가자 모두에게 취소 사유가 안내돼요.
          </p>
          {error && (
            <p
              role="alert"
              className="typography-caption-r-regular m-0 text-fg-system-error"
            >
              {error}
            </p>
          )}
        </div>
        <div className="flex gap-small px-inset-large py-inset-extra-large">
          <ActionButton
            variant="secondary"
            size="M"
            disabled={busy}
            onClick={onClose}
            className="flex-1"
          >
            닫기
          </ActionButton>
          <ActionButton
            size="M"
            disabled={!canSubmit}
            onClick={() => {
              if (reason) onSubmit(reason, detail.trim());
            }}
            className="flex-1"
          >
            매치 취소하기
          </ActionButton>
        </div>
      </div>
    </dialog>
  );
}
