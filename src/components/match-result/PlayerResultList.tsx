import { AlertBadge } from "@/components/common/AlertBadge";
import { Badge } from "@/design-system/Badge";
import { formatPoints } from "@/features/match-result/format";
import type { PlayerRecord } from "@/features/match-result/record";
import { PlayerAvatar } from "./PlayerAvatar";

type PlayerResultListProps = {
  records: PlayerRecord[];
};

/** 노쇼와 기권은 빨간 배지, 나머지는 회색 포인트 배지. 포인트가 없는 일반 매치는 노쇼·기권만 보여 줍니다. */
function ResultBadge({ outcome, points }: PlayerRecord) {
  const pointsLabel = points === null ? "" : formatPoints(points);
  if (outcome === "NO_SHOW" || outcome === "RETIRE_LOSS") {
    const label = outcome === "NO_SHOW" ? "노쇼" : "기권";
    return <AlertBadge>{`${label} ${pointsLabel}`.trim()}</AlertBadge>;
  }
  if (!pointsLabel) return null;
  return <Badge variant="neutral">{pointsLabel}</Badge>;
}

// MCH-05-04 플레이어별 보기: 플레이어마다 이긴 게임, 진 게임과 랭킹 포인트. 고칠 수 없고 게임 기록에 따라 바뀝니다.
export function PlayerResultList({ records }: PlayerResultListProps) {
  return (
    <ul className="m-0 flex list-none flex-col gap-medium px-inset-micro pt-inset-small pb-0">
      {records.map((record) => (
        <li key={record.userId} className="flex items-center gap-medium">
          <PlayerAvatar nickname={record.nickname} size="L" />
          <span className="typography-label-r-medium min-w-0 flex-1 truncate text-fg-neutral-default">
            {record.nickname}
          </span>
          <span className="typography-label-r-regular shrink-0 whitespace-nowrap text-fg-neutral-secondary">
            {record.wins + record.losses > 0
              ? `${record.wins}승 ${record.losses}패`
              : "기록 없음"}
          </span>
          <ResultBadge {...record} />
        </li>
      ))}
    </ul>
  );
}
