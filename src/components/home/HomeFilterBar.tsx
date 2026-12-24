import { useRef, useState } from "react";
import filterIcon from "../../../assets/icons/filter.svg";
import type { HomeSort } from "@/apis/home.types";
import { SelectionMenu } from "@/components/common/SelectionMenu";
import { FilterChip } from "@/design-system/FilterChip";
import { homeSortOptions } from "@/features/home/filter";

export type HomeSheet = "date" | "district" | "condition";

type HomeFilterBarProps = {
  sort: HomeSort;
  dateLabel: string;
  dateSelected: boolean;
  districtLabel: string;
  districtSelected: boolean;
  conditionLabel: string;
  conditionSelected: boolean;
  rankingOnly: boolean;
  onSort: (sort: HomeSort) => void;
  onOpenSheet: (sheet: HomeSheet) => void;
  onToggleRanking: () => void;
};

// 홈 '매치 찾기' 아래 필터 줄(filterarea 3154:18742)입니다. 정렬 버튼, 일시·지역·조건 칩, 랭킹매치 칩이 있습니다.
export function HomeFilterBar({
  sort,
  dateLabel,
  dateSelected,
  districtLabel,
  districtSelected,
  conditionLabel,
  conditionSelected,
  rankingOnly,
  onSort,
  onOpenSheet,
  onToggleRanking,
}: HomeFilterBarProps) {
  const [sortOpen, setSortOpen] = useState(false);
  const sortButton = useRef<HTMLButtonElement>(null);
  const sortLabel =
    homeSortOptions.find((option) => option.value === sort)?.label ?? "";

  function closeSort() {
    setSortOpen(false);
    sortButton.current?.focus({ preventScroll: true });
  }

  return (
    <div className="flex w-full items-center gap-micro">
      {/* 메뉴는 연 버튼과 같은 칸에 두어 버튼을 다시 눌러 닫을 수 있게 합니다. */}
      <div className="relative shrink-0">
        <button
          ref={sortButton}
          type="button"
          aria-label={`정렬: ${sortLabel}`}
          aria-haspopup="menu"
          aria-expanded={sortOpen}
          onClick={() => setSortOpen((open) => !open)}
          className="box-border grid size-9 cursor-pointer appearance-none place-items-center rounded-pill border-0 bg-neutral-default p-0 inset-ring inset-ring-stroke-neutral-default"
        >
          <span className="relative block size-5">
            <img
              src={filterIcon}
              alt=""
              className="absolute top-[3px] left-[3.5px] block"
            />
          </span>
        </button>
        {sortOpen && (
          <SelectionMenu
            label="정렬"
            options={homeSortOptions}
            value={sort}
            onSelect={(value) => {
              closeSort();
              onSort(value);
            }}
            onClose={closeSort}
            className="top-10 left-0 w-40"
          />
        )}
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-micro overflow-x-auto scrollbar-none">
        <FilterChip
          label={dateLabel}
          selected={dateSelected}
          aria-haspopup="dialog"
          onClick={() => onOpenSheet("date")}
        />
        <FilterChip
          label={districtLabel}
          selected={districtSelected}
          aria-haspopup="dialog"
          onClick={() => onOpenSheet("district")}
        />
        <FilterChip
          label={conditionLabel}
          selected={conditionSelected}
          aria-haspopup="dialog"
          onClick={() => onOpenSheet("condition")}
        />
        <FilterChip
          label="랭킹매치"
          selected={rankingOnly}
          onClick={onToggleRanking}
        />
      </div>
    </div>
  );
}
