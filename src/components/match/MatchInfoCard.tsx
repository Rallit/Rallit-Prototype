import type { ReactNode } from "react";
import placeholderImage from "../../../assets/images/match-request-placeholder.png";
import type { MatchFormat, MatchType } from "@/apis/matches.types";
import { InfoLine } from "@/components/common/InfoLine";
import { Badge } from "@/design-system/Badge";
import {
  formatMatchDateTime,
  formatNtrpRange,
  formatWon,
  matchFormatLabels,
  matchTypeLabels,
} from "@/features/player/format";

export type MatchInfo = {
  matchType: MatchType;
  format: MatchFormat;
  startsAt: string;
  courtName: string;
  courtDistrict: string;
  feePerPerson: number;
  ntrpMin: number | null;
  ntrpMax: number | null;
};

type MatchInfoCardProps = {
  match: MatchInfo;
  /** 유형 배지 앞에 붙일 배지. 예: 모집중 3/4 */
  leadingBadge?: ReactNode;
};

// 매치 한 건의 요약: 사진 자리와 참가비, 매치 유형·자치구 배지, 일시, 코트, 경기 방식과 NTRP.
// 받은 제안, 경기 제안의 '내가 연 매치', 참여 대기, 결과 화면이 함께 씁니다.
export function MatchInfoCard({ match, leadingBadge }: MatchInfoCardProps) {
  return (
    <div className="flex min-w-0 items-center gap-large">
      <div className="relative size-28 shrink-0 overflow-hidden rounded-md bg-neutral-weak">
        <img
          src={placeholderImage}
          alt=""
          className="absolute inset-0 size-full object-cover"
        />
        <span className="typography-caption-r-medium absolute right-inset-small bottom-inset-small rounded-sm bg-layer-overlay px-inset-small py-unit-4 text-fg-neutral-inverse">
          {formatWon(match.feePerPerson)}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-micro">
        <div className="flex flex-wrap gap-micro">
          {leadingBadge}
          <Badge variant={match.matchType === "RANKING" ? "brand" : "neutral"}>
            {matchTypeLabels[match.matchType]}
          </Badge>
          <Badge variant="blue">{match.courtDistrict}</Badge>
        </div>
        <p className="typography-label-l-bold m-0 mt-unit-4 truncate text-fg-neutral-default">
          {formatMatchDateTime(match.startsAt)}
        </p>
        <p className="typography-label-r-medium m-0 truncate text-fg-neutral-default">
          {match.courtName}
        </p>
        <InfoLine
          className="mt-unit-4"
          tone="tertiary"
          items={[
            matchFormatLabels[match.format],
            formatNtrpRange(match.ntrpMin, match.ntrpMax),
          ]}
        />
      </div>
    </div>
  );
}
