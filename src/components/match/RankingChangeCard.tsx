import type { RankingChange } from "@/apis/rankings.types";
import {
  basePointCopy,
  rankChangeText,
  upsetBonusCopy,
} from "@/features/match/result";

type RankingChangeCardProps = {
  change: RankingChange;
  /** 경기가 있는 주가 이번 주인지. 아니면 "그 주 참여"로 씁니다. */
  currentPeriod: boolean;
};

// 랭킹 변화 화면의 포인트(+변화)와 순위(이전 → 이후), 포인트 내역입니다.
export function RankingChangeCard({
  change,
  currentPeriod,
}: RankingChangeCardProps) {
  const rows = [
    {
      label: basePointCopy(change.outcome),
      value: `+${change.capped ? 0 : change.basePoints}P`,
    },
    ...(change.upsetBonus > 0 && !change.capped
      ? [{ label: upsetBonusCopy(change), value: `+${change.upsetBonus}P` }]
      : []),
    ...(change.capped
      ? [
          {
            label: "같은 상대와 한 달 3경기를 넘어 포인트 없음",
            value: "0P",
          },
        ]
      : []),
    {
      label: currentPeriod ? "이번 주 참여" : "그 주 참여",
      value: `${change.matchesInPeriod}경기`,
    },
  ];

  return (
    <section
      aria-label="포인트와 순위"
      className="flex flex-col gap-large rounded-lg bg-neutral-weak p-inset-large"
    >
      <div className="flex items-end justify-between gap-medium">
        <div className="flex flex-col gap-micro">
          <span className="typography-caption-r-medium text-fg-neutral-tertiary">
            포인트
          </span>
          <span className="flex items-baseline gap-small">
            <span className="typography-title-bold text-fg-neutral-default">
              {change.pointsAfter}P
            </span>
            <span className="typography-label-l-bold text-fg-accent-default">
              +{change.points}
            </span>
          </span>
        </div>
        <div className="flex flex-col items-end gap-micro">
          <span className="typography-caption-r-medium text-fg-neutral-tertiary">
            순위
          </span>
          <span className="typography-title-bold text-fg-neutral-default">
            {rankChangeText(change.rankBefore, change.rankAfter)}
          </span>
        </div>
      </div>
      <dl className="m-0 flex flex-col gap-small">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-start justify-between gap-medium"
          >
            <dt className="typography-label-r-medium break-keep text-fg-neutral-secondary">
              {row.label}
            </dt>
            <dd className="typography-label-r-bold m-0 shrink-0 text-fg-neutral-default">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
