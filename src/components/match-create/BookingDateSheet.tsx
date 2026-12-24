import { useState } from "react";
import { BottomCTA } from "@/design-system/BottomCTA";
import { BottomSheet } from "@/design-system/BottomSheet";
import { Calendar } from "@/design-system/Calendar";

type BookingDateSheetProps = {
  id: string;
  open: boolean;
  value: string | null;
  min: string;
  max: string;
  onConfirm: (date: string) => void;
  onDismiss: () => void;
};

/** 예약 일자 시트(HOME-03-07). 오늘부터 2주 안의 날짜를 고르고 [확인]을 눌러야 반영합니다. */
export function BookingDateSheet({
  id,
  open,
  value,
  min,
  max,
  onConfirm,
  onDismiss,
}: BookingDateSheetProps) {
  return (
    <BottomSheet
      id={id}
      title="예약 일자"
      open={open}
      onDismiss={onDismiss}
      backdrop="overlay"
    >
      {(dismiss) =>
        open && (
          <DateSheetContent
            initial={
              value !== null && value >= min && value <= max ? value : null
            }
            min={min}
            max={max}
            onConfirm={(date) => dismiss(() => onConfirm(date))}
          />
        )
      }
    </BottomSheet>
  );
}

function DateSheetContent({
  initial,
  min,
  max,
  onConfirm,
}: {
  initial: string | null;
  min: string;
  max: string;
  onConfirm: (date: string) => void;
}) {
  const [selected, setSelected] = useState(initial);

  return (
    <>
      <Calendar value={selected} onChange={setSelected} min={min} max={max} />
      <div className="pt-inset-large">
        <BottomCTA
          primaryAction={{
            children: "확인",
            disabled: selected === null,
            onClick: () => {
              if (selected !== null) onConfirm(selected);
            },
          }}
        />
      </div>
    </>
  );
}
