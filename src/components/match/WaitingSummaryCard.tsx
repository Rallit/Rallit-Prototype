import { Link } from "react-router";
import type { MyMatch } from "@/apis/matches.types";
import { Badge } from "@/design-system/Badge";
import { matchProgressPath } from "@/features/match/paths";
import {
  formatDateTimeClock,
  participantStatusLabels,
} from "@/features/match/status";

const MAX_ROWS = 2;

type WaitingSummaryCardProps = {
  /** 답할 기한이 가까운 순으로 정렬한 참여 대기 */
  matches: MyMatch[];
  allPath: string;
};

// 매치 현황(MCH-01-01) 맨 위의 '참여 대기 N' 카드. 수락 대기를 최대 2줄 요약하고 [전체보기]로 갑니다.
// 줄을 누르면 그 신청의 현황 화면으로 갑니다.
export function WaitingSummaryCard({
  matches,
  allPath,
}: WaitingSummaryCardProps) {
  return (
    <section
      aria-label="참여 대기"
      className="flex flex-col rounded-lg bg-neutral-default px-inset-large py-inset-medium"
    >
      <div className="flex items-center justify-between">
        <h2 className="typography-headline-bold m-0 text-fg-neutral-default">
          참여 대기 {matches.length}
        </h2>
        <Link
          to={allPath}
          className="typography-label-r-medium flex h-11 items-center text-fg-neutral-secondary no-underline"
        >
          전체보기
        </Link>
      </div>
      <ul className="m-0 flex list-none flex-col p-0">
        {matches.slice(0, MAX_ROWS).map((match) => (
          <li key={match.id}>
            <Link
              to={matchProgressPath(match.id)}
              className="flex min-w-0 items-center gap-small py-inset-small no-underline"
            >
              <Badge variant="neutral">
                {participantStatusLabels[match.myStatus]}
              </Badge>
              <span className="typography-label-l-medium shrink-0 text-fg-neutral-default">
                {formatDateTimeClock(match.startsAt)}
              </span>
              <span className="typography-label-r-medium min-w-0 flex-1 truncate text-fg-neutral-tertiary">
                {match.courtName}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
