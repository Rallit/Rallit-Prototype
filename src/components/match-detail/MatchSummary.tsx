import clockIcon from "../../../assets/icons/clock.svg";
import type { MatchCard } from "@/apis/matches.types";
import { Badge } from "@/design-system/Badge";
import { Divider } from "@/design-system/Divider";
import {
  matchConditionDetails,
  recruitClosingLabel,
} from "@/features/home/labels";
import { matchBadgeLabel } from "@/features/match/status";
import { formatMatchDateTime } from "@/features/player/format";

type MatchSummaryProps = {
  match: MatchCard;
};

// 매치 상세의 위쪽 정보: 모집 상태·랭킹 배지, 일시와 코트, 주소, 경기 조건, 모집 마감 시각입니다.
export function MatchSummary({ match }: MatchSummaryProps) {
  const details = matchConditionDetails(match);

  return (
    <section aria-label="매치 정보" className="flex flex-col gap-medium">
      <div className="flex flex-wrap gap-micro">
        <Badge>{matchBadgeLabel(match)}</Badge>
        {match.matchType === "RANKING" && <Badge variant="blue">랭킹</Badge>}
      </div>
      <div className="flex flex-col gap-small">
        <h2 className="typography-heading-bold m-0 flex flex-col break-keep text-fg-neutral-default">
          <span>{formatMatchDateTime(match.startsAt)}</span>
          <span>{match.courtName}</span>
        </h2>
        <p className="typography-label-r-medium m-0 break-keep text-fg-neutral-secondary">
          {match.courtAddress ?? match.courtDistrict}
        </p>
        <div className="flex flex-wrap items-center gap-medium">
          {details.map((detail, index) => (
            <span key={detail} className="flex items-center gap-medium">
              {index > 0 && <Divider orientation="vertical" length={16} />}
              <span className="typography-label-r-medium text-fg-neutral-secondary">
                {detail}
              </span>
            </span>
          ))}
        </div>
        <p className="typography-label-r-medium m-0 flex items-center gap-small rounded-sm bg-neutral-weak p-inset-small text-fg-neutral-secondary">
          <img src={clockIcon} alt="" className="block shrink-0" />
          {recruitClosingLabel(match.recruitClosesAt)}
        </p>
      </div>
    </section>
  );
}
