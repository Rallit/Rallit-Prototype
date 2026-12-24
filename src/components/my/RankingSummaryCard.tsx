import { useId, useState } from "react";
import infoIcon from "../../../assets/icons/info-subtle.svg";
import rankSymbol from "../../../assets/images/rank-symbol.svg";
import type { PlayerRankingPeriod } from "@/apis/rankings.types";
import { RankChange } from "@/components/ranking/RankChange";
import { FilterChip } from "@/design-system/FilterChip";
import { IconButton } from "@/design-system/IconButton";
import type { RankingSummaries } from "@/features/my/ranking";
import {
  periodLabels,
  rankingPeriods,
  winRateLabel,
} from "@/features/ranking/period";

type RankingSummaryCardProps = {
  summaries: RankingSummaries;
  /** 나와의 전적. 함께 친 적이 없으면 null이고 줄을 숨깁니다. */
  headToHead: { wins: number; losses: number } | null;
};

const rankTitles: Record<PlayerRankingPeriod, string> = {
  MONTH: "이번달 순위",
  WEEK: "이번주 순위",
};

// 공개 프로필(MY-01-08)의 '랭킹' 카드(4572:41597): 월간·주간 순위, 포인트와 변동, 전적·승률·참여, 나와의 전적.
// Figma의 순위 글자는 36px이지만 토큰에 없어 가장 큰 typography-title-bold(22px)를 씁니다.
export function RankingSummaryCard({
  summaries,
  headToHead,
}: RankingSummaryCardProps) {
  const infoId = useId();
  const [showInfo, setShowInfo] = useState(false);
  const [period, setPeriod] = useState<PlayerRankingPeriod>("MONTH");
  const { rank, points, change, wins, losses, matches } = summaries[period];
  const stats = [
    { label: "전적", value: `${wins}승 ${losses}패` },
    { label: "승률", value: winRateLabel(wins, losses) },
    { label: "참여", value: `${matches}경기` },
  ];

  return (
    <section
      aria-label="랭킹"
      className="flex flex-col gap-medium rounded-lg bg-neutral-default p-inset-large pb-[14px]"
    >
      <div className="flex flex-col gap-small">
        <div className="flex items-center gap-micro">
          <h2 className="typography-body-bold m-0 text-fg-neutral-default">
            랭킹
          </h2>
          <IconButton
            aria-label="랭킹 설명"
            aria-expanded={showInfo}
            aria-controls={infoId}
            icon={infoIcon}
            size="small"
            className="-m-3"
            onClick={() => setShowInfo((value) => !value)}
          />
        </div>
        {showInfo && (
          <p
            id={infoId}
            className="typography-caption-r-medium m-0 rounded-md bg-neutral-weak px-inset-medium py-inset-small break-keep whitespace-pre-line text-fg-neutral-secondary"
          >
            {`${periodLabels[period]} 랭킹 매치 포인트로 매긴 순위예요.\n승 4P · 무 2P · 패 1P · 노쇼·기권 -3P`}
          </p>
        )}
      </div>
      <div role="group" aria-label="순위 기간" className="flex gap-small">
        {rankingPeriods.map((option) => (
          <FilterChip
            key={option.value}
            label={option.label}
            selected={period === option.value}
            onClick={() => setPeriod(option.value)}
          />
        ))}
      </div>
      <div className="flex flex-col gap-medium">
        <div className="relative box-border flex h-[126px] flex-col justify-between overflow-hidden rounded-lg bg-linear-to-b/srgb from-secondary-default via-(--blue-100) via-64% to-(--blue-50) p-inset-large">
          <img
            src={rankSymbol}
            alt=""
            className="pointer-events-none absolute -top-0.5 right-0 block"
          />
          <div className="relative flex flex-col text-fg-neutral-inverse">
            <span className="typography-caption-r-regular">My Rank</span>
            <span className="typography-headline-bold">
              {rankTitles[period]}
            </span>
          </div>
          <div className="relative flex items-end justify-between text-fg-neutral-secondary">
            <span className="typography-title-bold">
              {rank === null ? "-위" : `${rank}위`}
            </span>
            <span className="flex items-center gap-micro">
              <span className="typography-headline-bold">{points}P</span>
              {rank !== null && <RankChange change={change} />}
            </span>
          </div>
        </div>
        <dl className="m-0 flex pt-inset-micro">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="flex min-w-0 flex-1 flex-col items-center gap-0.5"
            >
              <dt className="typography-caption-r-medium -my-0.5 text-fg-neutral-subtle">
                {stat.label}
              </dt>
              <dd className="typography-label-r-bold m-0 text-fg-neutral-default">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
        {headToHead && (
          <p className="m-0 flex items-center justify-between rounded-sm bg-neutral-weak px-inset-medium py-inset-micro">
            <span className="typography-caption-r-regular text-fg-neutral-secondary">
              나와의 전적
            </span>
            <span className="typography-caption-r-medium text-fg-neutral-default">
              {headToHead.wins}승 {headToHead.losses}패
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
