import type { PlayerRankingRow } from "@/apis/rankings.types";
import { ActionButton } from "@/design-system/ActionButton";
import { Profile } from "@/design-system/Profile";
import { winRateLabel } from "@/features/ranking/period";
import { RankChange } from "./RankChange";

type MyRankCardProps = {
  /** 이번 주 내 순위. 이번 주 경기가 없으면 null(미참여) */
  me: PlayerRankingRow | null;
  /** 바로 위 순위와의 포인트 차이. 1위면 null */
  pointsToNext: number | null;
  onFind: () => void;
};

// 랭킹 카드 2: 내 순위 (PLY-05-01 4182:41004, 미참여는 4182:41265)
export function MyRankCard({ me, pointsToNext, onFind }: MyRankCardProps) {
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
      className="box-border flex h-[230px] flex-col gap-unit-16 overflow-hidden rounded-lg bg-neutral-default p-inset-large-plus shadow-toast"
    >
      <div className="flex flex-col gap-unit-24">
        <div className="flex items-start gap-unit-16">
          <Profile size="M" className="size-14!" />
          <div className="flex min-w-0 flex-1 flex-col gap-small">
            <p className="typography-label-r-medium m-0 flex justify-between text-fg-neutral-subtle">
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
        <dl className="m-0 flex pt-inset-micro">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="flex min-w-0 flex-1 flex-col gap-0.5"
            >
              <dt className="typography-caption-r-medium whitespace-nowrap text-fg-neutral-subtle">
                {stat.label}
              </dt>
              <dd className="typography-label-r-bold m-0 whitespace-nowrap text-fg-neutral-default">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <ActionButton size="M" fullWidth onClick={onFind}>
        랭킹 매치 상대 찾기
      </ActionButton>
    </section>
  );
}
