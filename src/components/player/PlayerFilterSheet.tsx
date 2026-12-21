import { BottomSheet } from "@/design-system/BottomSheet";
import { Checkbox } from "@/design-system/Checkbox";
import {
  playerFilterOptions,
  type PlayerFilter,
} from "@/features/social/players";

type PlayerFilterSheetProps = {
  open: boolean;
  selected: readonly PlayerFilter[];
  onToggle: (filter: PlayerFilter) => void;
  onClose: () => void;
};

// 플레이어 찾기(PLY-02-01) 필터 아이콘을 누르면 여는 시트입니다.
// 필터 칩과 같은 세 조건을 설명과 함께 켜고 끕니다. 고른 조건을 모두 만족하는 플레이어만 보여 줍니다.
export function PlayerFilterSheet({
  open,
  selected,
  onToggle,
  onClose,
}: PlayerFilterSheetProps) {
  return (
    <BottomSheet
      id="player-filter"
      title="추천 조건"
      open={open}
      onDismiss={onClose}
    >
      {() => (
        <ul className="m-0 flex list-none flex-col gap-small px-inset-large pt-inset-small pb-inset-large">
          {playerFilterOptions.map((option) => (
            <li key={option.value}>
              <label className="flex cursor-pointer items-center gap-small">
                <Checkbox
                  checked={selected.includes(option.value)}
                  onChange={() => onToggle(option.value)}
                />
                <span className="flex min-w-0 flex-col">
                  <span className="typography-label-l-medium text-fg-neutral-default">
                    {option.label}
                  </span>
                  <span className="typography-caption-r-regular break-keep text-fg-neutral-tertiary">
                    {option.description}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </BottomSheet>
  );
}
