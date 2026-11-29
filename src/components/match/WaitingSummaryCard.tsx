import { Link } from "react-router";
import type { MyMatch } from "@/apis/matches.types";
import { Badge } from "@/design-system/Badge";
import { formatMatchDateTime } from "@/features/player/format";
import { participantStatusLabels } from "@/features/match/status";

const MAX_ROWS = 3;

type WaitingSummaryCardProps = {
  /** 입금 대기 먼저, 경기 시작 순으로 정렬한 참여 대기 */
  matches: MyMatch[];
  allPath: string;
};

// 매치 현황 맨 위의 '참여 대기 N' 카드. 입금 대기·수락 대기를 최대 3줄 요약하고 [전체보기]로 갑니다.
export function WaitingSummaryCard({
  matches,
  allPath,
}: WaitingSummaryCardProps) {
  return (
    <section
      aria-label="참여 대기"
      className="flex flex-col gap-medium rounded-lg bg-neutral-default p-inset-large"
    >
      <div className="flex items-center justify-between">
        <h2 className="typography-headline-bold m-0 text-fg-neutral-default">
          참여 대기 {matches.length}
        </h2>
        <Link
          to={allPath}
          className="typography-label-r-medium text-fg-neutral-tertiary"
        >
          전체보기
        </Link>
      </div>
      {matches.length === 0 ? (
        <p className="typography-caption-r-regular m-0 text-fg-neutral-tertiary">
          입금하거나 수락을 기다리는 신청이 없어요
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-medium p-0">
          {matches.slice(0, MAX_ROWS).map((match) => (
            <li key={match.id} className="flex min-w-0 items-center gap-small">
              <Badge
                variant={
                  match.myStatus === "PAYMENT_PENDING" ? "brand" : "neutral"
                }
              >
                {participantStatusLabels[match.myStatus]}
              </Badge>
              <span className="typography-label-r-bold shrink-0 text-fg-neutral-default">
                {formatMatchDateTime(match.startsAt)}
              </span>
              <span className="typography-caption-r-regular min-w-0 flex-1 truncate text-right text-fg-neutral-tertiary">
                {match.courtName}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
