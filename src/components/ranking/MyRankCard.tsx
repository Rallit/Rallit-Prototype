import type { PlayerRankingRow } from "@/apis/rankings.types";
import { ActionButton } from "@/design-system/ActionButton";
import { RankChange } from "./RankChange";
import { winRateLabel } from "@/features/ranking/period";

type MyRankCardProps = {
  me: PlayerRankingRow;
  /** 바로 위 순위까지 남은 포인트. 1위면 null */
  pointsToNext: number | null;
  onFind: () => void;
};

// 랭킹 화면의 '내 순위' 카드: 순위, 포인트와 변동, 전적·승률·참여·다음 순위까지, [랭킹 매치 상대 찾기].
export function MyRankCard({ me, pointsToNext, onFind }: MyRankCardProps) {
  const columns = [
    { label: "전적", value: `${me.wins}승 ${me.losses}패` },
    { label: "승률", value: winRateLabel(me.wins, me.losses) },
    { label: "참여", value: `${me.matches}경기` },
    {
      label: "다음 순위까지",
      value: pointsToNext === null ? "1위예요" : `${pointsToNext}P`,
    },
  ];

  return (
    <section
      aria-label="내 순위"
      className="flex flex-col gap-large rounded-lg bg-neutral-default p-inset-large"
    >
      <div className="flex flex-col gap-micro">
        <span className="typography-caption-r-medium text-fg-neutral-tertiary">
          내 순위
        </span>
        <div className="flex items-end justify-between">
          <span className="typography-title-bold text-fg-neutral-default">
            {me.pointsRank}위
          </span>
          <span className="flex items-center gap-micro">
            <span className="typography-label-l-bold text-fg-neutral-default">
              {me.points}P
            </span>
            <RankChange change={me.rankChange} />
          </span>
        </div>
      </div>
      <dl className="m-0 grid grid-cols-4 gap-small">
        {columns.map(({ label, value }) => (
          <div key={label} className="flex min-w-0 flex-col gap-unit-4">
            <dt className="typography-caption-r-medium truncate text-fg-neutral-tertiary">
              {label}
            </dt>
            <dd className="typography-label-r-bold m-0 text-fg-neutral-default">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <ActionButton size="M" fullWidth onClick={onFind}>
        랭킹 매치 상대 찾기
      </ActionButton>
    </section>
  );
}
