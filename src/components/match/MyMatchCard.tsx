import type { ReactNode } from "react";
import type { MyMatch } from "@/apis/matches.types";
import { MatchCard } from "@/components/common/MatchCard";
import { Badge } from "@/design-system/Badge";
import { matchConditionDetails } from "@/features/home/labels";
import { isUnderfilled, matchBadgeLabel } from "@/features/match/status";
import {
  formatDday,
  formatMatchDateTime,
  formatWon,
} from "@/features/player/format";

type MyMatchCardProps = {
  match: MyMatch;
  /** 누르면 갈 곳. 내가 연 매치는 신청자 관리, 참가한 매치는 신청 현황 */
  to: string;
  /** 배지 줄. 주지 않으면 매치 현황의 규칙(MatchStatusBadges)을 씁니다. */
  badges?: ReactNode;
};

/** 오늘과 내일 경기의 D-day 배지는 진한 파랑, 그보다 먼 날은 연한 파랑 */
function isSoon(dday: string) {
  return dday === "D-day" || dday === "D-1";
}

function DdayBadge({ dday }: { dday: string }) {
  return <Badge variant={isSoon(dday) ? "blue-inverse" : "blue"}>{dday}</Badge>;
}

/**
 * 매치 현황(MCH-01-01) 카드의 배지 규칙입니다.
 * - 모집중: "모집중 2/4"와 함께, 오늘·내일 경기면 D-day를, 더 멀면 지역을 보여 줍니다.
 * - 인원 미달(내가 연 매치에서 후속 조치를 골라야 함): "인원 미달"과 D-day
 * - 그 밖(매치 확정 등): D-day만
 */
function MatchStatusBadges({ match }: { match: MyMatch }) {
  const dday = formatDday(match.startsAt);
  if (match.isHost && isUnderfilled(match)) {
    return (
      <>
        <Badge variant="neutral">인원 미달</Badge>
        <DdayBadge dday={dday} />
      </>
    );
  }
  if (match.matchState !== "RECRUITING") return <DdayBadge dday={dday} />;
  return isSoon(dday) ? (
    <>
      <Badge variant="brand">{matchBadgeLabel(match)}</Badge>
      <DdayBadge dday={dday} />
    </>
  ) : (
    <RecruitingBadges match={match} />
  );
}

/** "모집중 2/4"와 지역 "서초구" */
export function RecruitingBadges({ match }: { match: MyMatch }) {
  return (
    <>
      <Badge variant="brand">{matchBadgeLabel(match)}</Badge>
      <Badge variant="blue">{match.courtDistrict}</Badge>
    </>
  );
}

// 매치 현황·참여 대기의 매치 카드입니다. 공통 MatchCard에 내 매치의 배지를 붙입니다.
export function MyMatchCard({ match, to, badges }: MyMatchCardProps) {
  return (
    <MatchCard
      dateLabel={formatMatchDateTime(match.startsAt)}
      courtName={match.courtName}
      details={matchConditionDetails(match)}
      priceLabel={
        match.feePerPerson > 0 ? formatWon(match.feePerPerson) : undefined
      }
      badges={badges ?? <MatchStatusBadges match={match} />}
      to={to}
    />
  );
}
