import { useState } from "react";
import starIcon from "../../../assets/icons/star-gray.svg";
import starFilledIcon from "../../../assets/icons/star-filled.svg";
import { BottomCTA } from "@/design-system/BottomCTA";
import { BottomSheet } from "@/design-system/BottomSheet";
import { SelectionChip } from "@/design-system/SelectionChip";
import {
  MAX_ACTIVITY_DISTRICTS,
  SEOUL_DISTRICTS,
  toggleValue,
} from "@/features/player/options";
import { SheetTabs } from "./SheetTabs";

type DistrictSheetProps = {
  /** 지금 적용된 지역 */
  selected: string[];
  favorites: string[];
  onToggleFavorite: (district: string) => void;
  onApply: (districts: string[]) => void;
  /** [지역 저장]: 고른 지역을 내 주 활동지역으로 저장하고 적용합니다. */
  onSaveRegion: (districts: string[]) => Promise<boolean>;
  onClose: () => void;
};

type Tab = "favorite" | "all";

const tabs = [
  { value: "favorite", label: "즐겨찾기" },
  { value: "all", label: "전체" },
] as const;

// 주 활동지역 시트(HOME-01-04 즐겨찾기, 빈 상태 3174:24958, HOME-01-05 전체)입니다.
// 처음에는 즐겨찾기 탭을 보여 주고, 별을 누르면 안내 없이 즐겨찾기에 더하거나 뺍니다.
export function DistrictSheet({
  selected,
  favorites,
  onToggleFavorite,
  onApply,
  onSaveRegion,
  onClose,
}: DistrictSheetProps) {
  return (
    <BottomSheet
      id="home-district-sheet"
      title="주 활동지역"
      open
      backdrop="overlay"
      onDismiss={onClose}
    >
      {(dismiss) => (
        <DistrictForm
          initial={selected}
          favorites={favorites}
          onToggleFavorite={onToggleFavorite}
          onApply={(districts) => dismiss(() => onApply(districts))}
          onSaveRegion={async (districts) => {
            // 저장에 실패하면 시트를 그대로 두어 고른 값을 잃지 않게 합니다.
            const saved = await onSaveRegion(districts);
            if (saved) dismiss();
            return saved;
          }}
        />
      )}
    </BottomSheet>
  );
}

type DistrictFormProps = {
  initial: string[];
  favorites: string[];
  onToggleFavorite: (district: string) => void;
  onApply: (districts: string[]) => void;
  onSaveRegion: (districts: string[]) => Promise<boolean>;
};

function DistrictForm({
  initial,
  favorites,
  onToggleFavorite,
  onApply,
  onSaveRegion,
}: DistrictFormProps) {
  const [tab, setTab] = useState<Tab>("favorite");
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const rows = tab === "favorite" ? favorites : [...SEOUL_DISTRICTS];
  const empty = rows.length === 0;

  function toggle(district: string) {
    setDraft((current) =>
      current.includes(district) || current.length < MAX_ACTIVITY_DISTRICTS
        ? toggleValue(current, district)
        : current,
    );
  }

  async function saveRegion() {
    setSaving(true);
    try {
      await onSaveRegion(draft);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <SheetTabs
        label="주 활동지역"
        tabs={tabs}
        value={tab}
        onChange={setTab}
      />
      {empty ? (
        <div className="flex h-[min(478px,calc(100dvh-260px))] items-center justify-center">
          <p className="typography-body-regular m-0 w-[280px] text-center text-fg-neutral-tertiary">
            등록된 지역이 없어요.
            <br />
            주로 찾는 지역을 추가해보세요.
          </p>
        </div>
      ) : (
        <ul className="m-0 h-[min(400px,calc(100dvh-340px))] list-none overflow-y-auto border-x-0 border-t border-b-0 border-solid border-stroke-neutral-weak p-0">
          {rows.map((district) => {
            const picked = draft.includes(district);
            const favorite = favorites.includes(district);
            return (
              <li
                key={district}
                className={`box-border flex h-[52px] items-center border-x-0 border-t-0 border-b border-solid border-stroke-neutral-weak ${picked ? "bg-secondary-inverse" : "bg-neutral-default"}`}
              >
                <button
                  type="button"
                  aria-pressed={picked}
                  onClick={() => toggle(district)}
                  className={`flex h-full min-w-0 flex-1 cursor-pointer appearance-none items-center border-0 bg-transparent py-0 pl-unit-16 text-left ${picked ? "typography-body-medium text-fg-accent-default" : "typography-label-l-regular text-fg-neutral-default"}`}
                >
                  {district}
                </button>
                <button
                  type="button"
                  aria-pressed={favorite}
                  aria-label={`${district} 즐겨찾기`}
                  onClick={() => onToggleFavorite(district)}
                  className="mr-1.5 grid size-11 shrink-0 cursor-pointer appearance-none place-items-center border-0 bg-transparent p-0"
                >
                  <img
                    src={favorite ? starFilledIcon : starIcon}
                    alt=""
                    className="block"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div
        className={`bg-neutral-default ${empty && draft.length === 0 ? "" : "border-x-0 border-t border-b-0 border-solid border-stroke-neutral-default"}`}
      >
        {draft.length > 0 && (
          <div className="flex flex-col gap-micro px-inset-large py-inset-small">
            <span className="typography-caption-r-medium text-fg-neutral-tertiary">
              {draft.length}/{MAX_ACTIVITY_DISTRICTS}
            </span>
            <div className="flex gap-micro overflow-x-auto scrollbar-none">
              {draft.map((district) => (
                <SelectionChip
                  key={district}
                  label={district}
                  onRemove={() =>
                    setDraft((current) =>
                      current.filter((item) => item !== district),
                    )
                  }
                  className="shrink-0"
                />
              ))}
            </div>
          </div>
        )}
        <div className="pt-inset-small">
          <BottomCTA
            layout="horizontal"
            secondaryAction={{
              variant: "tertiary",
              children: "지역 저장",
              disabled: draft.length === 0 || saving,
              onClick: () => void saveRegion(),
            }}
            primaryAction={{ children: "적용", onClick: () => onApply(draft) }}
          />
        </div>
      </div>
    </>
  );
}
