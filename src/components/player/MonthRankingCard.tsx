import type { PlayerStats } from "@/apis/players.types";

type MonthRankingCardProps = {
  stats: PlayerStats;
  /** 내 프로필이면 나와의 전적을 숨깁니다. */
  isMe: boolean;
};

function winRate(wins: number, losses: number) {
  const games = wins + losses;
  return games === 0 ? "-" : `${Math.round((wins / games) * 100)}%`;
}

// 플레이어 프로필의 '이번 달 랭킹' 카드입니다. 순위 변동은 지난달 같은 시점 대비입니다.
export function MonthRankingCard({ stats, isMe }: MonthRankingCardProps) {
  if (stats.monthRank === null) {
    return (
      <p className="typography-body-regular m-0 rounded-lg border border-solid border-stroke-neutral-default p-inset-large text-center text-fg-neutral-tertiary">
        이번 달에는 아직 경기 기록이 없어요
      </p>
    );
  }

  const change = stats.monthRankChange;
  const columns = [
    { label: "전적", value: `${stats.monthWins}승 ${stats.monthLosses}패` },
    { label: "승률", value: winRate(stats.monthWins, stats.monthLosses) },
    { label: "참여", value: `${stats.monthMatches}경기` },
  ];
  const hasHeadToHead = stats.myWinsAgainst + stats.myLossesAgainst > 0;

  return (
    <section
      aria-label="이번 달 랭킹"
      className="flex flex-col gap-medium rounded-lg border border-solid border-stroke-neutral-default p-inset-large"
    >
      <div className="flex items-center justify-between">
        <span className="typography-title-bold text-fg-neutral-default">
          {stats.monthRank}위
        </span>
        <span className="flex items-center gap-micro">
          <span className="typography-label-l-bold text-fg-neutral-default">
            {stats.monthPoints}P
          </span>
          {change !== null && change !== 0 && (
            <span
              className={`typography-label-r-medium ${change > 0 ? "text-fg-accent-default" : "text-fg-neutral-tertiary"}`}
              aria-label={`지난달 같은 시점보다 ${Math.abs(change)}계단 ${change > 0 ? "올라감" : "내려감"}`}
            >
              {change > 0 ? "▲" : "▼"}
              {Math.abs(change)}
            </span>
          )}
        </span>
      </div>
      <dl className="m-0 grid grid-cols-3">
        {columns.map(({ label, value }) => (
          <div key={label} className="flex flex-col gap-unit-4">
            <dt className="typography-caption-r-medium text-fg-neutral-tertiary">
              {label}
            </dt>
            <dd className="typography-label-l-medium m-0 text-fg-neutral-default">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {!isMe && hasHeadToHead && (
        <p className="typography-caption-r-regular m-0 text-fg-neutral-secondary">
          나와의 전적 {stats.myWinsAgainst}승 {stats.myLossesAgainst}패
        </p>
      )}
    </section>
  );
}
