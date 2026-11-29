import participantIcon from "../../../assets/icons/match-participant.svg";
import type { MyMatch } from "@/apis/matches.types";
import { Badge } from "@/design-system/Badge";
import {
  formatDday,
  formatTimeRange,
  matchFormatLabels,
} from "@/features/player/format";
import {
  headcountLabel,
  isAwaitingPayment,
  matchStateLabel,
  participantStatusLabels,
} from "@/features/match/status";

type MyMatchCardProps = {
  match: MyMatch;
};

// 매치 현황의 날짜별 매치 카드: 매치 상태·호스트·랭킹·내 신청 상태 배지, D-day, 시간과 코트, 인원과 경기 방식.
// 매치 상세 화면은 이번 범위가 아니라 누를 수 없습니다.
export function MyMatchCard({ match }: MyMatchCardProps) {
  const ownPayment = match.myStatus === "PAYMENT_PENDING";
  return (
    <article className="flex flex-col gap-small rounded-lg bg-neutral-default p-inset-large">
      <div className="flex items-start justify-between gap-small">
        <div className="flex flex-wrap gap-micro">
          {/* 내 입금이 남아 정원이 찬 매치는 '입금 대기 중' 대신 내 상태(입금 대기)만 보여 줍니다. */}
          {!(ownPayment && isAwaitingPayment(match)) && (
            <Badge
              variant={
                match.matchState === "CONFIRMED"
                  ? "blue"
                  : isAwaitingPayment(match)
                    ? "neutral"
                    : "brand"
              }
            >
              {matchStateLabel(match)}
            </Badge>
          )}
          {match.isHost && <Badge variant="neutral">호스트</Badge>}
          {match.matchType === "RANKING" && (
            <Badge variant="neutral">랭킹 매치</Badge>
          )}
          {match.myStatus !== "CONFIRMED" && (
            <Badge variant={ownPayment ? "brand" : "neutral"}>
              {participantStatusLabels[match.myStatus]}
            </Badge>
          )}
        </div>
        <span className="typography-label-r-bold shrink-0 text-fg-accent-assistive">
          {formatDday(match.startsAt)}
        </span>
      </div>
      <p className="typography-label-l-bold m-0 truncate text-fg-neutral-default">
        {formatTimeRange(match.startsAt, match.endsAt)} {match.courtName}
      </p>
      <p className="typography-label-r-medium m-0 flex items-center gap-small text-fg-neutral-secondary">
        <span className="flex items-center gap-unit-4">
          <img src={participantIcon} alt="" className="block size-4" />
          <span
            aria-label={
              isAwaitingPayment(match)
                ? `확정 ${match.confirmedCount}명, 입금 대기 ${match.activeCount - match.confirmedCount}명, 정원 ${match.capacity}명`
                : `인원 ${match.activeCount}명, 정원 ${match.capacity}명`
            }
          >
            {headcountLabel(match)}
          </span>
        </span>
        <span
          aria-hidden="true"
          className="block h-3 w-px bg-stroke-neutral-default"
        />
        <span>{matchFormatLabels[match.format]}</span>
      </p>
    </article>
  );
}
