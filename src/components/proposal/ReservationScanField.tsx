import { useRef } from "react";
import closeIcon from "../../../assets/icons/close.svg";
import { IconButton } from "@/design-system/IconButton";
import { UploadZone } from "@/design-system/UploadZone";

type ReservationScanFieldProps = {
  /** 고른 사진의 미리 보기 주소(브라우저 안에서만 씀). 고르기 전에는 null */
  previewUrl: string | null;
  /** 사진에서 읽은 일시. 예: "12.26 (토) 10시-12시" */
  timeLabel: string | null;
  courtLabel: string | null;
  onPick: (file: File) => void;
  onRemove: () => void;
};

// 매치 제안 '새로 입력'의 '예약 내역 스캔'(PLY-02-03)입니다.
// 예약 확인 화면 사진을 한 장 고르면 일시와 코트를 읽어 채웁니다. 사진은 이 화면에서 미리 보기만 하고 저장하지 않습니다.
export function ReservationScanField({
  previewUrl,
  timeLabel,
  courtLabel,
  onPick,
  onRemove,
}: ReservationScanFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <section className="flex flex-col gap-medium">
      <div className="flex items-center justify-between">
        <h2 className="typography-label-r-medium m-0 text-fg-neutral-secondary">
          예약 증빙 자료
        </h2>
        <span className="typography-caption-r-medium text-fg-neutral-subtle">
          {previewUrl ? 1 : 0}/1
        </span>
      </div>
      <div className="flex flex-col gap-micro">
        {previewUrl ? (
          <div className="box-border flex items-center gap-medium rounded-md bg-neutral-weak p-inset-medium">
            <img
              src={previewUrl}
              alt="올린 예약 내역"
              className="block size-[74px] shrink-0 rounded-sm object-cover"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-micro">
              <span className="typography-caption-r-medium text-fg-neutral-tertiary">
                예약 내역에서 읽었어요
              </span>
              {timeLabel && (
                <span className="typography-label-r-medium text-fg-neutral-default">
                  {timeLabel}
                </span>
              )}
              {courtLabel && (
                <span className="typography-label-r-medium break-keep text-fg-neutral-default">
                  {courtLabel}
                </span>
              )}
            </div>
            <IconButton
              aria-label="올린 예약 내역 지우기"
              icon={closeIcon}
              size="small"
              onClick={() => {
                if (inputRef.current) inputRef.current.value = "";
                onRemove();
              }}
              className="-m-unit-8 self-start"
            />
          </div>
        ) : (
          <UploadZone
            caption="예약 내역 또는 예약 확인 화면을 올려주세요"
            onClick={() => inputRef.current?.click()}
          />
        )}
        <p className="typography-caption-r-medium m-0 text-fg-neutral-tertiary">
          개인정보가 노출되지 않도록 주의해주세요
        </p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onPick(file);
        }}
      />
    </section>
  );
}
