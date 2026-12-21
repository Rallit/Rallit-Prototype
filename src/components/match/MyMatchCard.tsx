import type { ReactNode } from "react";
import type { MyMatch } from "@/apis/matches.types";
import { MatchCard } from "@/components/common/MatchCard";
import { Badge } from "@/design-system/Badge";
import { headcountLabel, isUnderfilled } from "@/features/match/status";
import {
  formatDday,
  formatMatchDateTime,
  formatNtrpRange,
  formatWon,
  matchFormatLabels,
} from "@/features/player/format";

type MyMatchCardProps = {
  match: MyMatch;
  /** 누르면 갈 곳. 내가 연 매치는 신청자 관리, 참가한 매치는 신청 현황 */
  to: string;
  /** 카드 아래에 붙일 것(참여 대기의 [신청 취소] 등) */
  footer?: ReactNode;
  /** 배지 줄. 주지 않으면 매치 상태와 D-day 배지를 붙입니다. */
  badges?: ReactNode;
};

/** D-day와 D-1은 진한 파랑, 그보다 먼 날은 연한 파랑 */
function DdayBadge({ startsAt }: { startsAt: string }) {
  const label = formatDday(startsAt);
  const soon = label === "D-day" || label === "D-1";
  return <Badge variant={soon ? "blue-inverse" : "blue"}>{label}</Badge>;
}

// 매치 현황·참여 대기의 매치 카드입니다. 공통 MatchCard에 내 매치의 배지를 붙입니다.
// 배지: 모집중 2/4(모집중일 때), 인원 미달(내가 연 매치의 마감이 지났을 때), D-day.
export function MyMatchCard({ match, to, footer, badges }: MyMatchCardProps) {
  const underfilled = match.isHost && isUnderfilled(match);
  const stateBadges = badges ?? (
    <>
      {underfilled ? (
        <Badge variant="neutral">인원 미달</Badge>
      ) : (
        match.matchState === "RECRUITING" && (
          <Badge variant="brand">모집중 {headcountLabel(match)}</Badge>
        )
      )}
      <DdayBadge startsAt={match.startsAt} />
    </>
  );

  const card = (
    <MatchCard
      dateLabel={formatMatchDateTime(match.startsAt)}
      courtName={match.courtName}
      details={[
        matchFormatLabels[match.format],
        formatNtrpRange(match.ntrpMin, match.ntrpMax),
      ]}
      priceLabel={
        match.feePerPerson > 0 ? formatWon(match.feePerPerson) : undefined
      }
      badges={stateBadges}
      to={to}
    />
  );

  if (!footer) return card;
  return (
    <div className="flex flex-col">
      {card}
      {footer}
    </div>
  );
}
