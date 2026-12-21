import { formatPoints, outcomeLabels } from "@/features/match-result/format";
import {
  pointsByOutcome,
  type PlayerRecord,
} from "@/features/match-result/record";
import { PlayerAvatar } from "./PlayerAvatar";

type PlayerResultListProps = {
  records: PlayerRecord[];
  /** 랭킹 매치면 지금 기록대로 확정될 때의 포인트를 보여 줍니다. */
  showPoints: boolean;
};

function recordText(record: PlayerRecord, showPoints: boolean) {
  const games = `${record.wins}승 ${record.losses}패`;
  if (!record.outcome) return games;
  const outcome = record.forfeit ? "기권·노쇼" : outcomeLabels[record.outcome];
  if (!showPoints) return `${games} · ${outcome}`;
  return `${games} · ${outcome} ${formatPoints(pointsByOutcome[record.outcome])}`;
}

// 게임 기록의 '플레이어별 보기': 플레이어마다 이긴 게임, 진 게임과 확정될 때의 결과
export function PlayerResultList({
  records,
  showPoints,
}: PlayerResultListProps) {
  return (
    <ul className="m-0 box-border flex w-full list-none flex-col gap-small rounded-md bg-neutral-weak p-inset-medium">
      {records.map((record) => (
        <li
          key={record.userId}
          className="flex items-center justify-between gap-small"
        >
          <span className="flex min-w-0 items-center gap-small">
            <PlayerAvatar nickname={record.nickname} size="S" />
            <span className="typography-label-r-regular min-w-0 truncate text-fg-neutral-secondary">
              {record.nickname}
            </span>
          </span>
          <span className="typography-label-r-medium shrink-0 text-right whitespace-nowrap text-fg-neutral-default">
            {recordText(record, showPoints)}
          </span>
        </li>
      ))}
    </ul>
  );
}
