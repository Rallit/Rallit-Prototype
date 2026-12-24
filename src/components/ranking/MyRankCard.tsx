import type { PlayerRankingRow } from "@/apis/rankings.types";
import { Profile } from "@/design-system/Profile";
import { winRateLabel } from "@/features/ranking/period";
import rallitSymbol from "../../../assets/images/rallit-symbol.svg";
import { RankChange } from "./RankChange";

type MyRankCardProps = {
  /** 이번 주 내 순위. 이번 주 경기가 없으면 null(미참여) */
  me: PlayerRankingRow | null;
  /** 바로 위 순위와의 포인트 차이. 1위면 null */
  pointsToNext: number | null;
};

// 랭킹 카드 2: 내 순위 (PLY-05-01 4476:35404, 미참여는 4449:39869).
// 1위는 따로 그린 화면이 없어 "다음 순위까지"만 "-"로 둡니다.
export function MyRankCard({ me, pointsToNext }: MyRankCardProps) {
  const stats = [
    { label: "전적", value: me ? `${me.wins}승 ${me.losses}패` : "0승 0패" },
    { label: "승률", value: me ? winRateLabel(me.wins, me.losses) : "0%" },
    { label: "참여", value: `${me?.matches ?? 0}경기` },
    {
      label: "다음 순위까지",
      value: me ? (pointsToNext === null ? "-" : `${pointsToNext}P`) : "0P",
    },
  ];

  return (
    <section
      aria-label="내 순위"
      className="relative box-border flex h-[230px] flex-col justify-between overflow-hidden rounded-lg bg-linear-to-b from-primary-default to-neutral-default p-inset-large-plus shadow-toast"
    >
      <img
        src={rallitSymbol}
        alt=""
        className="pointer-events-none absolute right-0 bottom-0 block"
      />
      <div className="relative flex items-start gap-large">
        <Profile size="M" className="size-14!" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <p className="typography-label-r-medium m-0 flex justify-between text-fg-neutral-secondary">
            <span>내 순위</span>
            {!me && <span>미참여</span>}
          </p>
          <div className="flex items-center justify-between">
            <p className="typography-title-bold m-0 text-fg-neutral-default">
              {me ? `${me.pointsRank}위` : "-위"}
            </p>
            <p className="m-0 flex items-center gap-1.5">
              <span className="typography-headline-bold text-fg-neutral-default">
                {me?.points ?? 0}P
              </span>
              {me && <RankChange change={me.rankChange} />}
            </p>
          </div>
        </div>
      </div>
      <dl className="relative m-0 grid grid-cols-2 gap-x-small gap-y-unit-16 p-inset-small">
        {stats.map((stat) => (
          <div key={stat.label} className="flex min-w-0 flex-col">
            <dt className="typography-caption-r-medium whitespace-nowrap text-fg-neutral-secondary">
              {stat.label}
            </dt>
            <dd className="typography-label-r-bold m-0 whitespace-nowrap text-fg-neutral-default">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
