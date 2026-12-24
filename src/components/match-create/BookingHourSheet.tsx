import { useState } from "react";
import { BottomCTA } from "@/design-system/BottomCTA";
import { BottomSheet } from "@/design-system/BottomSheet";
import { NumberWheel } from "@/design-system/NumberWheel";

type BookingHourSheetProps = {
  id: string;
  open: boolean;
  /** "몇 시부터" 또는 "몇 시까지" */
  title: string;
  first: number;
  last: number;
  /** 휠을 처음 열 때 가리킬 시각 */
  initial: number;
  onConfirm: (hour: number) => void;
  onDismiss: () => void;
};

/** 이용 시간 시트(HOME-03-08). 정각만 고릅니다. */
export function BookingHourSheet({
  id,
  open,
  title,
  first,
  last,
  initial,
  onConfirm,
  onDismiss,
}: BookingHourSheetProps) {
  return (
    <BottomSheet
      id={id}
      title={title}
      open={open}
      onDismiss={onDismiss}
      backdrop="overlay"
    >
      {(dismiss) =>
        open && (
          <HourSheetContent
            label={title}
            first={first}
            last={last}
            initial={Math.min(last, Math.max(first, initial))}
            onConfirm={(hour) => dismiss(() => onConfirm(hour))}
          />
        )
      }
    </BottomSheet>
  );
}

function HourSheetContent({
  label,
  first,
  last,
  initial,
  onConfirm,
}: {
  label: string;
  first: number;
  last: number;
  initial: number;
  onConfirm: (hour: number) => void;
}) {
  const [hour, setHour] = useState(initial);

  return (
    <>
      <div className="flex px-inset-large py-inset-small">
        <NumberWheel
          label={label}
          unit="시"
          first={first}
          last={last}
          value={hour}
          onChange={setHour}
        />
      </div>
      <BottomCTA
        primaryAction={{ children: "확인", onClick: () => onConfirm(hour) }}
      />
    </>
  );
}
