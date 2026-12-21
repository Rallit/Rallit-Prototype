import { useId, useState } from "react";
import { Checkbox } from "@/design-system/Checkbox";
import { Select } from "@/design-system/Select";
import { SelectionChip } from "@/design-system/SelectionChip";
import {
  isFormatDisabled,
  isSameGenderOnlyDisabled,
  type PreferenceDraft,
} from "@/features/onboarding/form";
import {
  matchFormatOptions,
  timeSlotOptions,
  toggleValue,
} from "@/features/player/options";
import { ActivityDistrictSheet } from "./ActivityDistrictSheet";

type PreferenceStepProps = {
  value: PreferenceDraft;
  onChange: (value: PreferenceDraft) => void;
};

// 온보딩 3단계 선호하는 매칭(Figma ONB-04-02~06)입니다.
export function PreferenceStep({ value, onChange }: PreferenceStepProps) {
  const districtLabelId = useId();
  const sheetId = useId();
  const [sheetOpen, setSheetOpen] = useState(false);
  const sameGenderOnlyDisabled = isSameGenderOnlyDisabled(value);

  return (
    <div className="mt-extra-large grid gap-large pb-inset-large">
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="typography-label-r-medium p-0 text-fg-neutral-secondary">
          선호 매치 유형
        </legend>
        <div className="mt-medium flex flex-wrap gap-small">
          {matchFormatOptions.map((option) => (
            <SelectionChip
              key={option.value}
              label={option.label}
              selected={value.formats.includes(option.value)}
              disabled={isFormatDisabled(value, option.value)}
              className="h-[38px]!"
              onClick={() =>
                onChange({
                  ...value,
                  formats: toggleValue(value.formats, option.value),
                })
              }
            />
          ))}
        </div>
        <label className="mt-medium flex w-fit items-center gap-micro">
          <Checkbox
            checked={value.sameGenderOnly}
            disabled={sameGenderOnlyDisabled}
            onChange={(event) =>
              onChange({ ...value, sameGenderOnly: event.target.checked })
            }
          />
          <span
            className={`typography-label-l-medium ${
              sameGenderOnlyDisabled
                ? "text-fg-neutral-subtle"
                : "text-fg-neutral-secondary"
            }`}
          >
            동성만
          </span>
        </label>
      </fieldset>

      <div className="grid gap-medium">
        <p
          id={districtLabelId}
          className="typography-label-r-medium m-0 text-fg-neutral-secondary"
        >
          주 활동 지역
        </p>
        <Select
          aria-labelledby={districtLabelId}
          aria-haspopup="dialog"
          aria-controls={sheetId}
          aria-expanded={sheetOpen}
          chipTrigger="dropdown"
          className="[&>div]:pr-inset-medium"
          chips={value.districts.map((district) => ({
            id: district,
            label: district,
          }))}
          onRemove={(district) =>
            onChange({
              ...value,
              districts: value.districts.filter((item) => item !== district),
            })
          }
          onClick={() => setSheetOpen(true)}
        />
        <ActivityDistrictSheet
          id={sheetId}
          open={sheetOpen}
          selected={value.districts}
          onClose={() => setSheetOpen(false)}
          onApply={(districts) => onChange({ ...value, districts })}
        />
      </div>

      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="typography-label-r-medium p-0 text-fg-neutral-secondary">
          선호 요일 및 시간대
        </legend>
        <div className="mt-medium flex flex-wrap gap-small">
          {timeSlotOptions.map((option) => (
            <SelectionChip
              key={option.value}
              label={option.label}
              selected={value.timeSlots.includes(option.value)}
              className="h-[38px]!"
              onClick={() =>
                onChange({
                  ...value,
                  timeSlots: toggleValue(value.timeSlots, option.value),
                })
              }
            />
          ))}
        </div>
      </fieldset>
    </div>
  );
}
