import { useId, useState } from "react";
import infoIcon from "../../../assets/icons/info-subtle.svg";
import { IconButton } from "@/design-system/IconButton";
import { winRate } from "@/features/my/format";

type RankingSummaryCardProps = {
  monthRank: number | null;
  monthPoints: number;
  /** 지난달 같은 시점 대비 순위 변동. 양수면 올라감 */
  monthRankChange: number | null;
  monthMatches: number;
  monthWins: number;
  monthLosses: number;
  /** 나와의 전적(공개 프로필). 기록이 없으면 null이고 줄을 숨깁니다. */
  headToHead?: { wins: number; losses: number } | null;
};

// 프로필의 '랭킹' 카드(MY-01-02, MY-01-06): 이번 달 순위·포인트·변동, 참여 매치, 승률.
export function RankingSummaryCard({
  monthRank,
  monthPoints,
  monthRankChange,
  monthMatches,
  monthWins,
  monthLosses,
  headToHead,
}: RankingSummaryCardProps) {
  const infoId = useId();
  const [showInfo, setShowInfo] = useState(false);
  const rate = winRate(monthWins, monthLosses);
  const change = monthRankChange;

  return (
    <section
      aria-label="랭킹"
      className="flex flex-col gap-medium rounded-lg bg-neutral-default p-inset-large"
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
            {
              "이번 달 랭킹 매치 포인트로 매긴 순위예요.\n승 4P · 무 2P · 패 1P · 노쇼·기권 -3P"
            }
          </p>
        )}
      </div>
      <div className="flex items-start justify-between">
        <div className="flex flex-col gap-micro">
          <span className="typography-title-bold text-fg-accent-default">
            {monthRank === null ? "-" : `${monthRank}위`}
          </span>
          <span className="typography-label-r-medium flex items-center gap-micro">
            <span className="text-fg-neutral-secondary">{monthPoints}P</span>
            {change !== null && change !== 0 && (
              <>
                <span
                  aria-hidden="true"
                  className={
                    change > 0
                      ? "text-fg-accent-default"
                      : "text-fg-neutral-tertiary"
                  }
                >
                  {change > 0 ? "▲" : "▼"}
                  {Math.abs(change)}
                </span>
                <span className="sr-only">
                  지난달 같은 시점보다 {Math.abs(change)}계단{" "}
                  {change > 0 ? "올라감" : "내려감"}
                </span>
              </>
            )}
          </span>
        </div>
        <dl className="m-0 flex min-w-[79px] flex-col items-stretch gap-small">
          <div className="flex items-center justify-between gap-medium">
            <dt className="typography-caption-r-medium text-fg-neutral-subtle">
              참여
            </dt>
            <dd className="typography-label-l-medium m-0 text-right text-fg-neutral-secondary">
              {monthMatches}매치
            </dd>
          </div>
          <div className="flex items-start justify-between gap-medium">
            <dt className="typography-caption-r-medium py-[2px] text-fg-neutral-subtle">
              승률
            </dt>
            <dd className="m-0 flex flex-col items-end text-right">
              <span className="typography-label-l-medium text-fg-neutral-secondary">
                {rate === null ? "-" : `${rate}%`}
              </span>
              <span className="typography-caption-r-regular text-fg-neutral-tertiary">
                {monthWins}승 {monthLosses}패
              </span>
            </dd>
          </div>
        </dl>
      </div>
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
    </section>
  );
}
