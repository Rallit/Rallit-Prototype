import { useId } from "react";
import rankIcon from "../../../assets/icons/rank.svg";
import dashedLine from "../../../assets/images/dashed-line.svg";
import type {
  PlayerRankingPeriod,
  PlayerRankingRow,
} from "@/apis/rankings.types";
import { Profile } from "@/design-system/Profile";
import { formatNtrp } from "@/features/player/format";
import {
  periodLabels,
  rankOf,
  rankingTableItems,
  type RankingSort,
} from "@/features/ranking/period";
import { RankChange } from "./RankChange";
import { RankingSortMenu } from "./RankingSortMenu";

type RankingTableProps = {
  period: PlayerRankingPeriod;
  rows: PlayerRankingRow[];
  sort: RankingSort;
  onSortChange: (sort: RankingSort) => void;
  onOpenPlayer: (userId: string) => void;
};

// 순위표(PLY-05-01 4182:40980, 비었을 때 4182:41265): 1~3위, 생략 구분선, 내 앞뒤 한 명. 내 줄은 파란 배경.
export function RankingTable({
  period,
  rows,
  sort,
  onSortChange,
  onOpenPlayer,
}: RankingTableProps) {
  const titleId = useId();
  const items = rankingTableItems(rows, sort);
  const empty = items.length === 0;

  return (
    <section
      aria-labelledby={titleId}
      className={`flex flex-col rounded-lg bg-neutral-default p-inset-large ${empty ? "gap-medium" : "gap-micro"}`}
    >
      <div className="flex items-center justify-between">
        <h2
          id={titleId}
          className="typography-headline-bold m-0 text-fg-neutral-default"
        >
          순위표
        </h2>
        <RankingSortMenu sort={sort} onSortChange={onSortChange} />
      </div>

      {empty ? (
        <div className="flex flex-col items-center gap-medium py-inset-extra-large text-center">
          <img src={rankIcon} alt="" className="block" />
          <div className="flex flex-col">
            <p className="typography-label-r-bold m-0 text-fg-neutral-default">
              아직 등록된 랭킹이 없어요
            </p>
            <p className="typography-caption-r-bold m-0 text-fg-neutral-tertiary">
              {periodLabels[period]} 첫 번째 랭커에 도전해 보세요
            </p>
          </div>
        </div>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-micro p-0">
          {items.map((item) =>
            item.kind === "gap" ? (
              <li
                key={item.key}
                aria-hidden="true"
                className="flex h-3 items-center justify-center overflow-hidden"
              >
                <img src={dashedLine} alt="" className="block shrink-0" />
              </li>
            ) : (
              <li key={item.row.userId}>
                <RankingRow
                  row={item.row}
                  sort={sort}
                  onOpen={() => onOpenPlayer(item.row.userId)}
                />
              </li>
            ),
          )}
        </ol>
      )}
    </section>
  );
}

function RankingRow({
  row,
  sort,
  onOpen,
}: {
  row: PlayerRankingRow;
  sort: RankingSort;
  onOpen: () => void;
}) {
  const rank = rankOf(row, sort);
  const name = row.isMe ? "나" : row.nickname;

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`box-border flex h-[60px] w-full cursor-pointer appearance-none items-center gap-medium rounded-md border-0 px-inset-small py-0 text-start ${row.isMe ? "bg-secondary-inverse" : "bg-transparent"}`}
    >
      <span className="typography-label-l-bold w-6 shrink-0 text-center text-fg-neutral-default">
        {rank}
        <span className="sr-only">위</span>
      </span>
      <Profile size="S" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="typography-label-l-bold truncate text-fg-neutral-default">
          {name}
        </span>
        <span className="typography-caption-r-medium flex items-center gap-1.5 whitespace-nowrap text-fg-neutral-tertiary">
          <span>NTRP {formatNtrp(row.ntrp)}</span>
          <span
            aria-hidden="true"
            className="block h-[11px] w-px shrink-0 bg-stroke-neutral-default"
          />
          <span>
            {row.wins}승 {row.losses}패
          </span>
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-0.5">
        <span className="typography-label-l-bold text-fg-neutral-default">
          {sort === "POINTS" ? `${row.points}P` : `${row.matches}경기`}
        </span>
        {sort === "POINTS" ? (
          <RankChange change={row.rankChange} />
        ) : (
          <span className="typography-caption-r-medium text-fg-neutral-tertiary">
            {row.points}P
          </span>
        )}
      </span>
    </button>
  );
}
