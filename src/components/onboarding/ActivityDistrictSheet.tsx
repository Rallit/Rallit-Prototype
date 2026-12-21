import { useState } from "react";
import { BottomCTA } from "@/design-system/BottomCTA";
import { BottomSheet } from "@/design-system/BottomSheet";
import { CascadingMenu } from "@/design-system/CascadingMenu";
import { SelectionChip } from "@/design-system/SelectionChip";
import {
  MAX_ACTIVITY_DISTRICTS,
  SEOUL_DISTRICTS,
  toggleValue,
} from "@/features/player/options";

const districtOptions = SEOUL_DISTRICTS.map((district) => ({
  id: district,
  label: district,
}));

type ActivityDistrictSheetProps = {
  id: string;
  open: boolean;
  selected: string[];
  onClose: () => void;
  onApply: (districts: string[]) => void;
};

// 온보딩 3단계의 주 활동지역 시트입니다(Figma ONB-04-05).
// [등록]을 눌러야 반영하고, X나 바깥을 눌러 닫으면 고른 값을 버립니다.
export function ActivityDistrictSheet({
  id,
  open,
  selected,
  onClose,
  onApply,
}: ActivityDistrictSheetProps) {
  return (
    <BottomSheet
      id={id}
      title="주 활동지역"
      open={open}
      onDismiss={onClose}
      backdrop="overlay"
      className="flex flex-col overflow-hidden [&>div]:min-h-0"
    >
      {(dismiss) =>
        // 닫혀 있을 때는 그리지 않아, 다시 열면 지금 값에서 시작합니다.
        open && (
          <DistrictPicker
            initial={selected}
            onApply={(districts) => dismiss(() => onApply(districts))}
          />
        )
      }
    </BottomSheet>
  );
}

function DistrictPicker({
  initial,
  onApply,
}: {
  initial: string[];
  onApply: (districts: string[]) => void;
}) {
  const [draft, setDraft] = useState(initial);

  function toggle(district: string) {
    setDraft((current) =>
      current.includes(district) || current.length < MAX_ACTIVITY_DISTRICTS
        ? toggleValue(current, district)
        : current,
    );
  }

  return (
    <>
      <div className="h-[401px] min-h-0 shrink scrollbar-none overflow-y-auto overscroll-y-contain [&_button]:h-[52px]">
        <CascadingMenu
          label="주 활동지역"
          options={districtOptions}
          selectedIds={draft}
          onToggle={toggle}
        />
      </div>
      <div className="shrink-0 border-x-0 border-t border-b-0 border-solid border-stroke-neutral-default">
        <div className="grid gap-micro px-inset-large py-inset-small">
          <p
            aria-live="polite"
            className="typography-caption-r-medium m-0 text-fg-neutral-tertiary"
          >
            <span className="sr-only">고른 지역 </span>
            {draft.length}/{MAX_ACTIVITY_DISTRICTS}
          </p>
          <div className="flex h-10 scrollbar-none gap-[5px] overflow-x-auto">
            {draft.map((district) => (
              <SelectionChip
                key={district}
                label={district}
                className="shrink-0"
                onRemove={() => toggle(district)}
              />
            ))}
          </div>
        </div>
        <div className="py-inset-small">
          <BottomCTA
            layout="horizontal"
            secondaryAction={{
              variant: "tertiary",
              children: "초기화",
              onClick: () => setDraft([]),
            }}
            primaryAction={{
              children: "등록",
              onClick: () => onApply(draft),
            }}
          />
        </div>
      </div>
    </>
  );
}
