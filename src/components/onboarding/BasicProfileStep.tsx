import { useRef, useState, type ChangeEvent } from "react";
import { Profile } from "@/design-system/Profile";
import { SelectionChip } from "@/design-system/SelectionChip";
import { TextInputField } from "@/design-system/TextInputField";
import {
  nicknameMaxLength,
  type BasicProfileDraft,
} from "@/features/onboarding/form";
import cameraIcon from "../../../assets/icons/camera.svg";

const genders = [
  { value: "MALE", label: "남성" },
  { value: "FEMALE", label: "여성" },
] as const;

const ageGroups = [
  { value: "TEENS", label: "10대" },
  { value: "TWENTIES", label: "20대" },
  { value: "THIRTIES", label: "30대" },
  { value: "FORTIES", label: "40대" },
  { value: "FIFTIES", label: "50대" },
  { value: "SIXTIES_OR_OLDER", label: "60대 이상" },
] as const;

const profilePhotoMaxBytes = 5 * 1024 * 1024;

type BasicProfileStepProps = {
  value: BasicProfileDraft;
  onChange: (value: BasicProfileDraft) => void;
  nicknameError?: string;
  /** 중복 닉네임이면 Figma ONB-02-05처럼 입력한 글자도 빨간색으로 보여 줍니다. */
  nicknameDuplicate?: boolean;
  onNicknameBlur: () => void;
  onCheckNickname?: () => void;
  checkingNickname: boolean;
  nicknameConfirmed: boolean;
  photoUrl: string | null;
  uploadingPhoto: boolean;
  photoUploadError: string;
  onSelectPhoto: (file: File) => void;
};

export function BasicProfileStep({
  value,
  onChange,
  nicknameError,
  nicknameDuplicate = false,
  onNicknameBlur,
  onCheckNickname,
  checkingNickname,
  nicknameConfirmed,
  photoUrl,
  uploadingPhoto,
  photoUploadError,
  onSelectPhoto,
}: BasicProfileStepProps) {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [photoError, setPhotoError] = useState("");

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || uploadingPhoto) return;

    const jpeg = /\.jpe?g$/i.test(file.name);
    const png = /\.png$/i.test(file.name);
    const supportedPhoto = file.type
      ? (jpeg && file.type === "image/jpeg") ||
        (png && file.type === "image/png")
      : jpeg || png;
    if (!supportedPhoto || file.size === 0) {
      setPhotoError("JPEG 또는 PNG 사진을 선택해 주세요.");
      return;
    }
    if (file.size > profilePhotoMaxBytes) {
      setPhotoError("5MB 이하의 사진을 선택해 주세요.");
      return;
    }

    setPhotoError("");
    onSelectPhoto(file);
  }

  const nicknameAccessory = nicknameConfirmed
    ? { trailingIcon: "check" as const }
    : onCheckNickname
      ? {
          trailingAction: {
            label: checkingNickname ? "확인 중" : "중복",
            onClick: onCheckNickname,
            disabled: checkingNickname,
          },
        }
      : {};

  return (
    <div className="mt-extra-large">
      <div className="grid justify-items-center gap-small">
        <button
          type="button"
          aria-label="프로필 사진 선택"
          disabled={uploadingPhoto}
          className="relative grid size-24 cursor-pointer place-items-center rounded-pill border-0 bg-transparent p-0 disabled:cursor-default"
          onClick={() => photoInputRef.current?.click()}
        >
          <Profile src={photoUrl} />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-0 bottom-0 box-border grid size-8 place-items-center rounded-pill border border-solid border-stroke-neutral-default bg-neutral-default"
          >
            <img src={cameraIcon} alt="" className="block" />
          </span>
        </button>
        <input
          ref={photoInputRef}
          type="file"
          accept="image/jpeg,image/png,.jpg,.jpeg,.png"
          hidden
          disabled={uploadingPhoto}
          onChange={handlePhotoChange}
        />
        {uploadingPhoto && (
          <p
            role="status"
            className="typography-caption-r-regular m-0 text-fg-neutral-tertiary"
          >
            사진을 등록하고 있어요.
          </p>
        )}
        {(photoError || photoUploadError) && (
          <p
            role="alert"
            className="typography-caption-r-regular m-0 text-fg-system-error"
          >
            {photoError || photoUploadError}
          </p>
        )}
      </div>

      <div className="mt-inset-extra-large grid gap-large">
        <div className="grid gap-medium">
          <div className="flex items-center justify-between">
            <label
              htmlFor="onboarding-nickname"
              className="typography-label-r-medium text-fg-neutral-secondary"
            >
              닉네임
            </label>
            <span className="typography-caption-r-medium text-fg-neutral-subtle">
              {value.nickname.length}/{nicknameMaxLength}
            </span>
          </div>
          <TextInputField
            {...nicknameAccessory}
            id="onboarding-nickname"
            value={value.nickname}
            onChange={(event) =>
              onChange({ ...value, nickname: event.currentTarget.value })
            }
            onBlur={onNicknameBlur}
            maxLength={nicknameMaxLength}
            placeholder="닉네임을 입력해 주세요"
            caption={
              nicknameConfirmed
                ? undefined
                : "서비스 내에서 프로필에 표시됩니다."
            }
            error={nicknameError}
            errorAppearance="outline"
            className={
              nicknameDuplicate ? "[&_input]:text-fg-system-error" : undefined
            }
          />
        </div>

        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="typography-label-r-medium p-0 text-fg-neutral-secondary">
            성별
          </legend>
          <div className="mt-medium flex flex-wrap gap-small">
            {genders.map(({ label, value: gender }) => (
              <SelectionChip
                key={gender}
                label={label}
                className="h-[38px]!"
                selected={value.gender === gender}
                onClick={() =>
                  onChange({
                    ...value,
                    gender: value.gender === gender ? null : gender,
                  })
                }
              />
            ))}
          </div>
        </fieldset>

        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="typography-label-r-medium p-0 text-fg-neutral-secondary">
            연령대
          </legend>
          <div className="mt-medium flex flex-wrap gap-small">
            {ageGroups.map(({ label, value: ageGroup }) => (
              <SelectionChip
                key={ageGroup}
                label={label}
                className="h-[38px]!"
                selected={value.ageGroup === ageGroup}
                onClick={() =>
                  onChange({
                    ...value,
                    ageGroup: value.ageGroup === ageGroup ? null : ageGroup,
                  })
                }
              />
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  );
}
