import type { Court } from "@/apis/matches.types";
import { BottomSheet } from "@/design-system/BottomSheet";
import { CascadingMenu } from "@/design-system/CascadingMenu";

type CourtPickerSheetProps = {
  open: boolean;
  courts: Court[];
  selectedId: string | null;
  onClose: () => void;
  onSelect: (courtId: string) => void;
};

// 경기 제안 시트의 코트 선택 시트입니다. 고르면 바로 닫힙니다.
export function CourtPickerSheet({
  open,
  courts,
  selectedId,
  onClose,
  onSelect,
}: CourtPickerSheetProps) {
  return (
    <BottomSheet
      id="court-picker"
      title="코트"
      open={open}
      onDismiss={onClose}
      className="max-h-[80dvh] overflow-y-auto"
    >
      {(dismiss) => (
        <CascadingMenu
          label="코트"
          options={courts.map((court) => ({
            id: court.id,
            label: `${court.name} · ${court.district}`,
          }))}
          selectedIds={selectedId ? [selectedId] : []}
          onToggle={(courtId) => dismiss(() => onSelect(courtId))}
        />
      )}
    </BottomSheet>
  );
}
