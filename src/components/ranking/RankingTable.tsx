import { useState } from "react";
import downIcon from "../../../assets/icons/chevron-down.svg";
import type { PlayerRankingRow } from "@/apis/rankings.types";
import { DropdownMenu } from "@/design-system/DropdownMenu";
import { Profile } from "@/design-system/Profile";
import { TextButton } from "@/design-system/TextButton";
import { RankChange } from "./RankChange";
import {
  rankOf,
  rankingSortOptions,
  rankingTableItems,
  type RankingSort,
} from "@/features/ranking/period";

type RankingTableProps = {
  rows: PlayerRankingRow[];
  sort: RankingSort;
  onSortChange: (sort: RankingSort) => void;
  onOpenPlayer: (userId: string) => void;
  emptyMessage: string;
};

// 순위표: 정렬 드롭다운(포인트순·참여순), 상위권과 내 주변, 사이 생략 구분선, 내 행 강조, 전체 보기.
export function RankingTable({
  rows,
  sort,
  onSortChange,
  onOpenPlayer,
  emptyMessage,
}: RankingTableProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const items = rankingTableItems(rows, sort, expanded);
  const hiddenCount =
    rows.length - items.filter((item) => item.kind === "row").length;
  const sortLabel =
    rankingSortOptions.find((option) => option.value === sort)?.label ?? "";

  return (
    <section
      aria-label="순위표"
      className="flex flex-col gap-medium rounded-lg bg-neutral-default p-inset-large"
    >
      <div className="relative flex items-center justify-between">
        <h2 className="typography-headline-bold m-0 text-fg-neutral-default">
          순위표
        </h2>
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
          className="typography-label-r-medium flex h-10 cursor-pointer appearance-none items-center gap-micro rounded-md border border-solid border-stroke-neutral-default bg-neutral-default px-inset-medium text-fg-neutral-default"
        >
          {sortLabel}
          <img src={downIcon} alt="" className="block size-5" />
        </button>
        <DropdownMenu
          open={menuOpen}
          label="순위표 기준"
          onClose={() => setMenuOpen(false)}
          className="top-full right-0 mt-unit-4 w-[200px]"
          items={rankingSortOptions.map((option) => ({
            label: `${option.label} · ${option.description}`,
            onSelect: () => onSortChange(option.value),
          }))}
        />
      </div>

      {rows.length === 0 ? (
        <p className="typography-body-regular m-0 py-inset-extra-large text-center text-fg-neutral-tertiary">
          {emptyMessage}
        </p>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-micro p-0">
          {items.map((item) =>
            item.kind === "gap" ? (
              <li
                key={item.key}
                aria-hidden="true"
                className="my-inset-small border-x-0 border-t border-b-0 border-dashed border-stroke-neutral-default"
              />
            ) : (
              <li key={item.row.userId}>
                <button
                  type="button"
                  onClick={() => onOpenPlayer(item.row.userId)}
                  aria-label={`${rankOf(item.row, sort)}위 ${item.row.nickname} 프로필 보기`}
                  className={`flex w-full cursor-pointer appearance-none items-center gap-medium rounded-md border-0 px-inset-small py-inset-small text-start ${item.row.isMe ? "bg-secondary-inverse" : "bg-transparent"}`}
                >
                  <span className="typography-label-l-bold w-6 shrink-0 text-center text-fg-neutral-default">
                    {rankOf(item.row, sort)}
                  </span>
                  <Profile size="S" />
                  <span className="flex min-w-0 flex-1 flex-col gap-unit-4">
                    <span className="typography-label-l-medium truncate text-fg-neutral-default">
                      {item.row.isMe ? "나" : item.row.nickname}
                    </span>
                    <span className="typography-caption-r-regular truncate text-fg-neutral-tertiary">
                      NTRP {item.row.ntrp ?? "-"} · {item.row.wins}승{" "}
                      {item.row.losses}패
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-unit-4">
                    <span className="typography-label-l-bold text-fg-neutral-default">
                      {sort === "POINTS"
                        ? `${item.row.points}P`
                        : `${item.row.matches}경기`}
                    </span>
                    {sort === "POINTS" ? (
                      <RankChange change={item.row.rankChange} />
                    ) : (
                      <span className="typography-caption-r-regular text-fg-neutral-tertiary">
                        {item.row.points}P
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ),
          )}
        </ol>
      )}

      {(hiddenCount > 0 || expanded) && (
        <div className="flex justify-center">
          <TextButton
            label={expanded ? "접기" : `순위표 전체 보기 (${rows.length}명)`}
            onClick={() => setExpanded((current) => !current)}
          />
        </div>
      )}
    </section>
  );
}
