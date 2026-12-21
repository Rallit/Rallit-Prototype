import { useState } from "react";
import type { HomeFilter, SavedTimeRange } from "@/apis/home.types";
import { BottomCTA } from "@/design-system/BottomCTA";
import { BottomSheet } from "@/design-system/BottomSheet";
import { NumberWheel } from "@/design-system/NumberWheel";
import { SelectionChip } from "@/design-system/SelectionChip";
import {
  CALENDAR_DAYS,
  FIRST_START_HOUR,
  LAST_END_HOUR,
  LAST_START_HOUR,
} from "@/features/home/filter";
import { calendarRange, hourRangeLabel } from "@/features/home/time";
import { MultiDateCalendar } from "./MultiDateCalendar";
import { SheetTabs } from "./SheetTabs";

type DateTimeValue = Pick<HomeFilter, "dates" | "startHour" | "endHour">;

type DateTimeSheetProps = {
  filter: HomeFilter;
  savedRanges: SavedTimeRange[];
  onApply: (value: DateTimeValue) => void;
  /** [설정 저장]: 지금 고른 시간대를 저장 칩 줄에 더합니다. */
  onSaveRange: (startHour: number, endHour: number) => Promise<void>;
  onClose: () => void;
};

type Tab = "date" | "time";

const tabs = [
  { value: "date", label: "날짜" },
  { value: "time", label: "시간" },
] as const;

// 일시 시트(HOME-01-02 날짜, HOME-01-03 시간)입니다.
// X나 바깥을 눌러 닫으면 고른 값은 적용하지 않습니다(R-06).
export function DateTimeSheet({
  filter,
  savedRanges,
  onApply,
  onSaveRange,
  onClose,
}: DateTimeSheetProps) {
  return (
    <BottomSheet
      id="home-date-sheet"
      title="일시"
      open
      backdrop="overlay"
      onDismiss={onClose}
    >
      {(dismiss) => (
        <DateTimeForm
          filter={filter}
          savedRanges={savedRanges}
          onSaveRange={onSaveRange}
          onApply={(value) => dismiss(() => onApply(value))}
        />
      )}
    </BottomSheet>
  );
}

function DateTimeForm({
  filter,
  savedRanges,
  onSaveRange,
  onApply,
}: Omit<DateTimeSheetProps, "onClose">) {
  const [tab, setTab] = useState<Tab>("date");
  const [dates, setDates] = useState(filter.dates);
  const [startHour, setStartHour] = useState(
    filter.startHour ?? FIRST_START_HOUR,
  );
  const [endHour, setEndHour] = useState(filter.endHour ?? LAST_END_HOUR);
  // 저장 칩을 누르면 휠을 다시 그려 그 시각으로 돌립니다.
  const [wheelKey, setWheelKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const range = calendarRange(CALENDAR_DAYS);
  const validTime = endHour > startHour;
  const alreadySaved = savedRanges.some(
    (saved) => saved.startHour === startHour && saved.endHour === endHour,
  );

  function apply() {
    // 6시~24시는 시간 조건이 없는 것과 같으므로 비워 둡니다.
    // 날짜 탭에서 적용할 때 시간이 앞뒤가 바뀌어 있으면 시간 조건을 뺍니다.
    const noTime =
      !validTime || (startHour <= FIRST_START_HOUR && endHour >= LAST_END_HOUR);
    onApply({
      dates,
      startHour: noTime ? null : startHour,
      endHour: noTime ? null : endHour,
    });
  }

  function pickSaved(saved: SavedTimeRange) {
    setStartHour(saved.startHour);
    setEndHour(saved.endHour);
    setWheelKey((key) => key + 1);
  }

  async function saveRange() {
    setSaving(true);
    try {
      await onSaveRange(startHour, endHour);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <SheetTabs label="일시" tabs={tabs} value={tab} onChange={setTab} />
      {tab === "date" ? (
        <MultiDateCalendar
          value={dates}
          onChange={setDates}
          min={range.min}
          max={range.max}
        />
      ) : (
        <>
          {savedRanges.length > 0 && (
            <div className="flex gap-small overflow-x-auto px-inset-large py-inset-medium scrollbar-none">
              {savedRanges.map((saved) => (
                <SelectionChip
                  key={saved.id}
                  label={hourRangeLabel(saved.startHour, saved.endHour)}
                  selected={
                    saved.startHour === startHour && saved.endHour === endHour
                  }
                  onClick={() => pickSaved(saved)}
                  className="shrink-0"
                />
              ))}
            </div>
          )}
          <div
            key={wheelKey}
            className="box-border flex h-[258px] items-center gap-small p-inset-large"
          >
            <NumberWheel
              label="시작 시각"
              unit=":00"
              first={FIRST_START_HOUR}
              last={LAST_START_HOUR}
              value={startHour}
              onChange={setStartHour}
            />
            <NumberWheel
              label="종료 시각"
              unit=":00"
              first={FIRST_START_HOUR + 1}
              last={LAST_END_HOUR}
              value={endHour}
              onChange={setEndHour}
            />
          </div>
          {!validTime && (
            <p className="typography-caption-r-regular m-0 px-inset-large text-fg-system-error">
              종료 시각은 시작 시각보다 늦어야 해요
            </p>
          )}
        </>
      )}
      <div className="pt-inset-large">
        {tab === "date" ? (
          <BottomCTA primaryAction={{ children: "적용", onClick: apply }} />
        ) : (
          <BottomCTA
            layout="horizontal"
            secondaryAction={{
              variant: "tertiary",
              children: "설정 저장",
              disabled: !validTime || alreadySaved || saving,
              onClick: () => void saveRange(),
            }}
            primaryAction={{
              children: "적용",
              disabled: !validTime,
              onClick: apply,
            }}
          />
        )}
      </div>
    </>
  );
}
