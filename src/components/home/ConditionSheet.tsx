import { useId, useState } from "react";
import type { HomeCondition } from "@/apis/home.types";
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

/** 조건 시트의 왼쪽 버튼 글자. 문구가 아직 정해지지 않아(Figma 메모 4634:41151) 여기 한 곳에서만 고치면 됩니다. */
const LOAD_LAST_CONDITION_LABEL = "이전 설정 불러오기";

type ConditionSheetProps = {
  /** 지금 적용된 조건 */
  condition: HomeCondition;
  /** 마지막으로 적용했던 조건. 없으면 null이고 불러오기 버튼이 비활성입니다. */
  lastCondition: HomeCondition | null;
  onApply: (condition: HomeCondition) => void;
  onClose: () => void;
};

/** 동성만은 성별을 나누는 경기(단식·랠리·복식)를 골랐을 때만 고를 수 있습니다. 혼합복식과는 함께 못 고릅니다. */
function canChooseSameGender(formats: MatchFormat[]) {
  return formats.length > 0 && !formats.includes("MIXED_DOUBLES");
}

// 조건 시트(HOME-01-06, 3154:19282)입니다. X나 바깥을 눌러 닫으면 고른 값은 적용하지 않습니다(R-06).
// [이전 설정 불러오기]는 시트의 값만 채우고, 목록은 [적용]을 눌러야 바뀝니다.
export function ConditionSheet({
  condition,
  lastCondition,
  onApply,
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
          condition={condition}
          lastCondition={lastCondition}
          onApply={(value) => dismiss(() => onApply(value))}
        />
      )}
    </BottomSheet>
  );
}

function ConditionForm({
  condition,
  lastCondition,
  onApply,
}: Omit<ConditionSheetProps, "onClose">) {
  const checkboxId = useId();
  const [formats, setFormats] = useState(condition.formats);
  const [sameGenderOnly, setSameGenderOnly] = useState(
    condition.sameGenderOnly,
  );
  const [ntrp, setNtrp] = useState(ntrpSliderValue(condition));
  const sameGenderEnabled = canChooseSameGender(formats);

  function loadLast() {
    if (!lastCondition) return;
    setFormats(lastCondition.formats);
    setSameGenderOnly(lastCondition.sameGenderOnly);
    setNtrp(ntrpSliderValue(lastCondition));
  }

  function apply() {
    onApply({
      formats,
      sameGenderOnly: sameGenderEnabled && sameGenderOnly,
      ...ntrpFromSlider(ntrp),
    });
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
            children: LOAD_LAST_CONDITION_LABEL,
            disabled: lastCondition === null,
            onClick: loadLast,
          }}
          primaryAction={{ children: "적용", onClick: apply }}
        />
      </div>
    </>
  );
}
