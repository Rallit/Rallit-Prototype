import { useState } from "react";
import { BottomCTA } from "@/design-system/BottomCTA";
import { BottomSheet } from "@/design-system/BottomSheet";
import { CascadingMenu } from "@/design-system/CascadingMenu";
import {
  MAX_ACTIVITY_DISTRICTS,
  SEOUL_DISTRICTS,
  toggleValue,
} from "@/features/player/options";

const districtOptions = SEOUL_DISTRICTS.map((district) => ({
  id: district,
  label: district,
}));

type DistrictPickerSheetProps = {
  open: boolean;
  selected: string[];
  onClose: () => void;
  onChange: (districts: string[]) => void;
};

// 프로필 완성 화면의 주 활동 지역(서울 자치구 1~3개) 선택 시트입니다.
export function DistrictPickerSheet({
  open,
  selected,
  onClose,
  onChange,
}: DistrictPickerSheetProps) {
  return (
    <BottomSheet
      id="district-picker"
      title="주 활동 지역"
      open={open}
      onDismiss={onClose}
      className="max-h-[80dvh] overflow-y-auto"
    >
      {(dismiss) => (
        <DistrictPicker
          initial={selected}
          onDone={(districts) => dismiss(() => onChange(districts))}
        />
      )}
    </BottomSheet>
  );
}

function DistrictPicker({
  initial,
  onDone,
}: {
  initial: string[];
  onDone: (districts: string[]) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const full = draft.length >= MAX_ACTIVITY_DISTRICTS;

  return (
    <>
      <p className="typography-caption-r-regular m-0 px-inset-large pb-inset-small text-fg-neutral-tertiary">
        {full
          ? `최대 ${MAX_ACTIVITY_DISTRICTS}개까지 고를 수 있어요`
          : `${MAX_ACTIVITY_DISTRICTS}개까지 고를 수 있어요 (${draft.length}/${MAX_ACTIVITY_DISTRICTS})`}
      </p>
      <div>
        <CascadingMenu
          options={districtOptions}
          selectedIds={draft}
          onToggle={(district) =>
            setDraft((current) =>
              current.includes(district) ||
              current.length < MAX_ACTIVITY_DISTRICTS
                ? toggleValue(current, district)
                : current,
            )
          }
        />
      </div>
      <div className="sticky bottom-0 bg-neutral-default pt-inset-medium">
        <BottomCTA
          primaryAction={{
            children: "선택 완료",
            disabled: draft.length === 0,
            onClick: () => onDone(draft),
          }}
        />
      </div>
    </>
  );
}
