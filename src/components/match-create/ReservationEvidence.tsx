import { useRef } from "react";
import closeIcon from "../../../assets/icons/close.svg";
import { UploadZone } from "@/design-system/UploadZone";
import { ErrorCaption } from "./ErrorCaption";

type ReservationEvidenceProps = {
  /** 고른 사진의 미리보기 주소(object URL). 사진은 저장하지 않습니다. */
  photoUrl: string | null;
  /** 사진을 읽지 못했을 때 안내 문구 */
  failureMessage: string | null;
  disabled?: boolean;
  onPick: (file: File) => void;
  onRemove: () => void;
};

/** 예약 증빙 자료: 예약 캡처 한 장 올리기(HOME-03-02~04) */
export function ReservationEvidence({
  photoUrl,
  failureMessage,
  disabled = false,
  onPick,
  onRemove,
}: ReservationEvidenceProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <section
      aria-label="예약 증빙 자료"
      className="flex w-full flex-col gap-medium"
    >
      <div className="flex items-center justify-between">
        <h2 className="typography-label-r-medium m-0 text-fg-neutral-secondary">
          예약 증빙 자료
        </h2>
        <span className="typography-caption-r-medium text-fg-neutral-subtle">
          {photoUrl ? "1/1" : "0/1"}
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) onPick(file);
        }}
      />

      {photoUrl ? (
        <>
          <div className="relative size-[98px]">
            <img
              src={photoUrl}
              alt="올린 예약 내역"
              className="box-border block size-full rounded-sm border border-solid border-stroke-neutral-default object-cover"
            />
            <button
              type="button"
              aria-label="사진 지우기"
              disabled={disabled}
              onClick={onRemove}
              className="absolute top-[-9px] left-[76px] box-border grid cursor-pointer appearance-none place-items-center rounded-pill border border-solid border-stroke-neutral-default bg-neutral-default p-inset-micro disabled:cursor-default"
            >
              <img src={closeIcon} alt="" className="block" />
            </button>
          </div>
          {failureMessage && <ErrorCaption message={failureMessage} />}
        </>
      ) : (
        <div className="flex flex-col gap-small">
          <UploadZone
            caption="예약 내역 또는 예약 확인 화면을 올려주세요"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          />
          <p className="typography-caption-r-medium m-0 text-fg-neutral-tertiary">
            개인정보가 노출되지 않도록 주의해주세요
          </p>
        </div>
      )}
    </section>
  );
}
