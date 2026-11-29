import type { MyMatch } from "@/apis/matches.types";
import { Badge } from "@/design-system/Badge";
import { formatMatchDateTime } from "@/features/player/format";
import { participantStatusLabels } from "@/features/match/status";

type EndedApplicationListProps = {
  matches: MyMatch[];
};

// 참여 대기 전체보기의 끝난 신청(거절됨·만료·취소함) 목록입니다.
export function EndedApplicationList({ matches }: EndedApplicationListProps) {
  return (
    <ul className="m-0 flex list-none flex-col gap-medium rounded-lg bg-neutral-default p-inset-large">
      {matches.map((match) => (
        <li key={match.id} className="flex min-w-0 items-center gap-small">
          <Badge variant="neutral">
            {participantStatusLabels[match.myStatus]}
          </Badge>
          <span className="typography-label-r-bold shrink-0 text-fg-neutral-secondary">
            {formatMatchDateTime(match.startsAt)}
          </span>
          <span className="typography-caption-r-regular min-w-0 flex-1 truncate text-right text-fg-neutral-subtle">
            {match.courtName}
          </span>
        </li>
      ))}
    </ul>
  );
}
