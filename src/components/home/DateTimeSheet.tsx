import { useState, type PropsWithChildren } from "react";
import type { HomeFilter, SavedTimeRange } from "@/apis/home.types";
import { BottomCTA } from "@/design-system/BottomCTA";
import { BottomSheet } from "@/design-system/BottomSheet";
import { NumberWheel } from "@/design-system/NumberWheel";
import { SelectionChip } from "@/design-system/SelectionChip";
import { TextButton } from "@/design-system/TextButton";
import {
  CALENDAR_DAYS,
  FIRST_START_HOUR,
  LAST_END_HOUR,
  LAST_START_HOUR,
  MAX_FILTER_DATES,
  MAX_SAVED_TIME_RANGES,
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
  /** 편집에서 저장 칩의 X를 눌렀을 때 */
  onRemoveRange: (range: SavedTimeRange) => void;
  onClose: () => void;
};

type Tab = "date" | "time";

const tabs = [
  { value: "date", label: "날짜" },
  { value: "time", label: "시간" },
] as const;

// 일시 시트(HOME-01-02 날짜, HOME-01-03 시간 4634:40775, 저장 시간 편집 4634:40843)입니다.
// X나 바깥을 눌러 닫으면 고른 값은 적용하지 않습니다(R-06).
export function DateTimeSheet({
  filter,
  savedRanges,
  onApply,
  onSaveRange,
  onRemoveRange,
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
          onRemoveRange={onRemoveRange}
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
  onRemoveRange,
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
  // [편집]을 누르면 저장 칩에 X가 생깁니다. 끝내는 버튼이 없어서 휠을 돌리거나, 시간을 저장하거나, 탭을 바꾸면 돌아옵니다.
  const [editing, setEditing] = useState(false);
  const range = calendarRange(CALENDAR_DAYS);
  const validTime = endHour > startHour;
  const alreadySaved = savedRanges.some(
    (saved) => saved.startHour === startHour && saved.endHour === endHour,
  );
  const savedFull = savedRanges.length >= MAX_SAVED_TIME_RANGES;
  const timeNote = !validTime
    ? "종료 시각은 시작 시각보다 늦어야 해요"
    : savedFull && !alreadySaved
      ? `시간은 ${MAX_SAVED_TIME_RANGES}개까지 저장할 수 있어요`
      : null;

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
    setEditing(false);
    setSaving(true);
    try {
      await onSaveRange(startHour, endHour);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <SheetTabs
        label="일시"
        tabs={tabs}
        value={tab}
        onChange={(next) => {
          setTab(next);
          setEditing(false);
        }}
      />
      {tab === "date" ? (
        <>
          <MultiDateCalendar
            value={dates}
            onChange={setDates}
            min={range.min}
            max={range.max}
            maxCount={MAX_FILTER_DATES}
          />
          {dates.length >= MAX_FILTER_DATES && (
            <SheetNote>
              날짜는 최대 {MAX_FILTER_DATES}개까지 고를 수 있어요
            </SheetNote>
          )}
          <div className="pt-inset-large">
            <BottomCTA primaryAction={{ children: "적용", onClick: apply }} />
          </div>
        </>
      ) : (
        <>
          {savedRanges.length > 0 && (
            <div className="flex h-[68px] shrink-0 items-center">
              <div className="flex min-w-0 flex-1 gap-micro overflow-x-auto px-inset-large scrollbar-none">
                {savedRanges.map((saved) => {
                  const label = hourRangeLabel(saved.startHour, saved.endHour);
                  return editing ? (
                    <SelectionChip
                      key={saved.id}
                      label={label}
                      onRemove={() => {
                        onRemoveRange(saved);
                        if (savedRanges.length === 1) setEditing(false);
                      }}
                      className="shrink-0"
                    />
                  ) : (
                    <SelectionChip
                      key={saved.id}
                      label={label}
                      selected={
                        saved.startHour === startHour &&
                        saved.endHour === endHour
                      }
                      onClick={() => pickSaved(saved)}
                      className="shrink-0"
                    />
                  );
                })}
              </div>
              {!editing && (
                <TextButton
                  label="편집"
                  aria-label="저장한 시간 편집"
                  onClick={() => setEditing(true)}
                  className="mr-unit-16 shrink-0"
                />
              )}
            </div>
          )}
          <div className="relative">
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
                onChange={(hour) => {
                  setStartHour(hour);
                  setEditing(false);
                }}
              />
              <NumberWheel
                label="종료 시각"
                unit=":00"
                first={FIRST_START_HOUR + 1}
                last={LAST_END_HOUR}
                value={endHour}
                onChange={(hour) => {
                  setEndHour(hour);
                  setEditing(false);
                }}
              />
            </div>
            {/* 휠 아래 여백 안에 두어 안내가 나타나도 시트 높이가 바뀌지 않습니다. */}
            <div className="absolute inset-x-0 bottom-0">
              {timeNote && <SheetNote error={!validTime}>{timeNote}</SheetNote>}
            </div>
          </div>
          <div className="pt-inset-large">
            <BottomCTA
              layout="horizontal"
              secondaryAction={{
                variant: "tertiary",
                children: "설정 저장",
                disabled: !validTime || alreadySaved || savedFull || saving,
                onClick: () => void saveRange(),
              }}
              primaryAction={{
                children: "적용하기",
                disabled: !validTime,
                onClick: apply,
              }}
            />
          </div>
        </>
      )}
    </>
  );
}

type SheetNoteProps = PropsWithChildren<{ error?: boolean }>;

/** 버튼 위의 한 줄 안내 */
function SheetNote({ error = false, children }: SheetNoteProps) {
  return (
    <p
      role="status"
      className={`typography-caption-r-regular m-0 px-inset-large text-center ${error ? "text-fg-system-error" : "text-fg-neutral-tertiary"}`}
    >
      {children}
    </p>
  );
}
