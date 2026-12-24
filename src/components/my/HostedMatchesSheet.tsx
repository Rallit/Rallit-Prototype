import type { MatchCard as Match } from "@/apis/matches.types";
import { MatchCard } from "@/components/common/MatchCard";
import { Badge } from "@/design-system/Badge";
import { BottomSheet } from "@/design-system/BottomSheet";
import { matchConditionDetails } from "@/features/home/labels";
import { matchDetailPath } from "@/features/match/paths";
import { matchCardPrice, openMatchBadgeLabel } from "@/features/my/format";
import { formatMatchDateTime } from "@/features/player/format";
import { EmptyText } from "./EmptyText";

type HostedMatchesSheetProps = {
  open: boolean;
  matches: Match[];
  onClose: () => void;
};

// 공개 프로필(MY-01-08)의 '호스팅 매치 >'를 누르면 여는 시트입니다. 그 사람이 연 모집 중 매치를 보여 줍니다.
// Figma에 다음 화면이 없어 새 경로를 만들지 않고 시트로 엽니다.
export function HostedMatchesSheet({
  open,
  matches,
  onClose,
}: HostedMatchesSheetProps) {
  return (
    <BottomSheet
      id="hosted-matches-sheet"
      title="호스팅 매치"
      open={open}
      onDismiss={onClose}
      className="max-h-[85dvh] overflow-y-auto"
    >
      {() =>
        matches.length === 0 ? (
          <EmptyText lines={["지금 모집 중인 매치가 없어요"]} />
        ) : (
          <div className="flex flex-col gap-small bg-neutral-weak p-inset-large">
            {matches.map((match) => (
              <MatchCard
                key={match.id}
                className="shrink-0"
                dateLabel={formatMatchDateTime(match.startsAt)}
                courtName={match.courtName}
                details={matchConditionDetails(match)}
                priceLabel={matchCardPrice(match)}
                badges={<Badge>{openMatchBadgeLabel(match)}</Badge>}
                to={matchDetailPath(match.id)}
              />
            ))}
          </div>
        )
      }
    </BottomSheet>
  );
}
