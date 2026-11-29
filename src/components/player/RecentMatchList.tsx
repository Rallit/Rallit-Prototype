import type { PlayerRecentMatch } from "@/apis/players.types";
import { InfoLine } from "@/components/common/InfoLine";
import { Badge } from "@/design-system/Badge";
import {
  formatMonthDay,
  formatScore,
  matchFormatLabels,
  matchTypeLabels,
} from "@/features/player/format";

type RecentMatchListProps = {
  matches: PlayerRecentMatch[];
};

function resultBadge(match: PlayerRecentMatch) {
  if (match.outcome === "WIN" || match.outcome === "RETIRE_WIN") {
    return <Badge variant="blue">승</Badge>;
  }
  if (match.outcome === "PARTICIPATION") {
    return <Badge variant="neutral">완료</Badge>;
  }
  return <Badge variant="neutral">패</Badge>;
}

// 플레이어 프로필의 최근 경기입니다. 랭킹 매치는 상대와 스코어, 일반·랠리 매치는 인원을 보여 줍니다.
export function RecentMatchList({ matches }: RecentMatchListProps) {
  if (matches.length === 0) {
    return (
      <p className="typography-body-regular m-0 py-inset-medium text-fg-neutral-tertiary">
        아직 경기 기록이 없어요
      </p>
    );
  }

  return (
    <ul className="m-0 flex list-none flex-col gap-large p-0">
      {matches.map((match) => {
        const ranked = match.outcome !== "PARTICIPATION";
        const title = ranked
          ? `vs ${match.opponentNicknames.join("·")}`
          : `${matchFormatLabels[match.format]} ${match.participantCount}명`;
        const details =
          ranked && match.myGames && match.opponentGames
            ? [
                formatScore(match.myGames, match.opponentGames),
                matchTypeLabels[match.matchType],
              ]
            : [matchTypeLabels[match.matchType]];

        return (
          <li key={match.matchId} className="flex items-center gap-medium">
            <span className="typography-caption-r-regular w-10 shrink-0 text-fg-neutral-tertiary">
              {formatMonthDay(match.playedAt)}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-unit-4">
              <span className="typography-label-l-bold truncate text-fg-neutral-default">
                {title}
              </span>
              <InfoLine items={details} />
            </span>
            {resultBadge(match)}
          </li>
        );
      })}
    </ul>
  );
}
