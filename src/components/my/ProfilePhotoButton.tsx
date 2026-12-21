import { useEffect, useRef, useState, type ChangeEvent } from "react";
import cameraIcon from "../../../assets/icons/camera.svg";
import { Profile } from "@/design-system/Profile";

const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

type ProfilePhotoButtonProps = {
  /** 지금 프로필 사진. 사진을 저장하지 않으므로 보통 비어 있습니다. */
  imageSrc?: string | null;
};

// 프로필 수정(MY-01-03)의 사진(96)과 카메라 버튼.
// 고른 사진은 이 화면에서 미리보기만 하고 어디에도 올리거나 저장하지 않습니다(회의 결정).
export function ProfilePhotoButton({ imageSrc }: ProfilePhotoButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (previewUrl) return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    if (!/^image\/(jpeg|png)$/.test(file.type) || file.size === 0) {
      setError("JPEG 또는 PNG 사진을 선택해 주세요.");
      return;
    }
    if (file.size > PHOTO_MAX_BYTES) {
      setError("5MB 이하의 사진을 선택해 주세요.");
      return;
    }
    setError("");
    setPreviewUrl(URL.createObjectURL(file));
  }

  return (
    <div className="grid justify-items-center gap-small">
      <button
        type="button"
        aria-label="프로필 사진 선택"
        className="relative grid size-24 cursor-pointer place-items-center rounded-pill border-0 bg-transparent p-0"
        onClick={() => inputRef.current?.click()}
      >
        <Profile size="L" src={previewUrl ?? imageSrc} />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-0 bottom-0 box-border grid size-8 place-items-center rounded-pill border border-solid border-stroke-neutral-default bg-neutral-default"
        >
          <img src={cameraIcon} alt="" className="block" />
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,.jpg,.jpeg,.png"
        hidden
        onChange={handleChange}
      />
      {previewUrl && !error && (
        <p className="typography-caption-r-regular m-0 text-fg-neutral-tertiary">
          사진은 이 화면에서만 보이고 저장되지 않아요.
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="typography-caption-r-regular m-0 text-fg-system-error"
        >
          {error}
        </p>
      )}
    </div>
  );
}
