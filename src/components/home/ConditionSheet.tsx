import { useId, useState } from "react";
import type { HomeFilter } from "@/apis/home.types";
import type { MatchFormat } from "@/apis/matches.types";
import { BottomCTA } from "@/design-system/BottomCTA";
import { BottomSheet } from "@/design-system/BottomSheet";
import { Checkbox } from "@/design-system/Checkbox";
import { RangeSlider } from "@/design-system/RangeSlider";
import { SelectionChip } from "@/design-system/SelectionChip";
import {
  NTRP_SLIDER,
  formatSliderNtrp,
  ntrpFromSlider,
  ntrpSliderValue,
} from "@/features/home/filter";
import { matchFormatOptions, toggleValue } from "@/features/player/options";

type ConditionValue = Pick<
  HomeFilter,
  "formats" | "sameGenderOnly" | "ntrpMin" | "ntrpMax"
>;

type ConditionSheetProps = {
  filter: HomeFilter;
  onApply: (value: ConditionValue) => void;
  /** [기본값 설정]: 고른 매치 유형과 동성만을 내 프로필 선호로 저장하고 적용합니다. */
  onSaveDefault: (value: ConditionValue) => Promise<boolean>;
  onClose: () => void;
};

/** 동성만은 성별을 나누는 경기(단식·랠리·복식)를 골랐을 때만 고를 수 있습니다. 혼합복식과는 함께 못 고릅니다. */
function canChooseSameGender(formats: MatchFormat[]) {
  return formats.length > 0 && !formats.includes("MIXED_DOUBLES");
}

// 조건 시트(HOME-01-06)입니다. X나 바깥을 눌러 닫으면 고른 값은 적용하지 않습니다(R-06).
export function ConditionSheet({
  filter,
  onApply,
  onSaveDefault,
  onClose,
}: ConditionSheetProps) {
  return (
    <BottomSheet
      id="home-condition-sheet"
      title="조건"
      open
      backdrop="overlay"
      onDismiss={onClose}
    >
      {(dismiss) => (
        <ConditionForm
          filter={filter}
          onApply={(value) => dismiss(() => onApply(value))}
          onSaveDefault={async (value) => {
            // 저장에 실패하면 시트를 그대로 두어 고른 값을 잃지 않게 합니다.
            const saved = await onSaveDefault(value);
            if (saved) dismiss();
            return saved;
          }}
        />
      )}
    </BottomSheet>
  );
}

function ConditionForm({
  filter,
  onApply,
  onSaveDefault,
}: Omit<ConditionSheetProps, "onClose">) {
  const checkboxId = useId();
  const [formats, setFormats] = useState(filter.formats);
  const [sameGenderOnly, setSameGenderOnly] = useState(filter.sameGenderOnly);
  const [ntrp, setNtrp] = useState(ntrpSliderValue(filter));
  const [saving, setSaving] = useState(false);
  const sameGenderEnabled = canChooseSameGender(formats);

  function value(): ConditionValue {
    return {
      formats,
      sameGenderOnly: sameGenderEnabled && sameGenderOnly,
      ...ntrpFromSlider(ntrp),
    };
  }

  async function saveDefault() {
    setSaving(true);
    try {
      await onSaveDefault(value());
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <section className="flex flex-col gap-medium p-inset-large">
        <h3 className="typography-label-r-medium m-0 text-fg-neutral-secondary">
          희망 매치 유형
        </h3>
        <div className="flex flex-col gap-medium">
          <div className="flex flex-wrap gap-small">
            {matchFormatOptions.map((option) => (
              <SelectionChip
                key={option.value}
                label={option.label}
                selected={formats.includes(option.value)}
                onClick={() =>
                  setFormats((current) => toggleValue(current, option.value))
                }
              />
            ))}
          </div>
          <div className="flex items-center gap-micro">
            <Checkbox
              id={checkboxId}
              checked={sameGenderEnabled && sameGenderOnly}
              disabled={!sameGenderEnabled}
              onChange={(event) => setSameGenderOnly(event.target.checked)}
            />
            <label
              htmlFor={checkboxId}
              className={`typography-label-l-medium ${sameGenderEnabled ? "cursor-pointer text-fg-neutral-default" : "text-fg-neutral-subtle"}`}
            >
              동성만
            </label>
          </div>
        </div>
      </section>
      <section className="flex flex-col gap-medium p-inset-large">
        <h3 className="typography-label-r-medium m-0 text-fg-neutral-secondary">
          희망 플레이어 실력
        </h3>
        <RangeSlider
          min={NTRP_SLIDER.min}
          max={NTRP_SLIDER.max}
          step={NTRP_SLIDER.step}
          minLabel="최소 NTRP"
          maxLabel="최대 NTRP"
          formatValue={formatSliderNtrp}
          value={ntrp}
          onChange={([min, max]) => setNtrp([min, max])}
        />
      </section>
      <div className="pt-inset-large">
        <BottomCTA
          layout="horizontal"
          secondaryAction={{
            variant: "tertiary",
            children: "기본값 설정",
            disabled: formats.length === 0 || saving,
            onClick: () => void saveDefault(),
          }}
          primaryAction={{ children: "적용", onClick: () => onApply(value()) }}
        />
      </div>
    </>
  );
}
