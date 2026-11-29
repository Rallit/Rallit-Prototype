import closeIcon from "../../../assets/icons/close.svg";
import type { MatchProposal } from "@/apis/proposals.types";
import { InfoLine } from "@/components/common/InfoLine";
import { Badge } from "@/design-system/Badge";
import { IconButton } from "@/design-system/IconButton";
import { Profile } from "@/design-system/Profile";
import {
  formatMatchDateTime,
  matchFormatLabels,
  proposalStatusLabels,
} from "@/features/player/format";

type SentProposalListProps = {
  proposals: MatchProposal[];
  busyId: string | null;
  onOpenProfile: (userId: string) => void;
  onHide: (proposalId: string) => void;
};

// 소셜 화면의 보낸 제안 목록입니다. 응답 대기가 아닌 제안은 X로 지울 수 있습니다.
export function SentProposalList({
  proposals,
  busyId,
  onOpenProfile,
  onHide,
}: SentProposalListProps) {
  return (
    <ul className="m-0 flex list-none flex-col gap-inset-large rounded-lg bg-neutral-default p-inset-large">
      {proposals.map((proposal) => (
        <li key={proposal.id} className="flex items-center gap-medium">
          <button
            type="button"
            onClick={() => onOpenProfile(proposal.counterpartId)}
            aria-label={`${proposal.counterpartNickname} 프로필 보기`}
            className="flex min-w-0 flex-1 cursor-pointer appearance-none items-center gap-medium border-0 bg-transparent p-0 text-start"
          >
            <Profile size="S" />
            <span className="flex min-w-0 flex-col gap-unit-4">
              <span className="typography-label-l-medium truncate text-fg-neutral-default">
                {proposal.counterpartNickname}
              </span>
              <InfoLine
                items={[
                  formatMatchDateTime(proposal.startsAt),
                  matchFormatLabels[proposal.format],
                ]}
              />
            </span>
          </button>
          <span className="flex shrink-0 items-center gap-small">
            <Badge
              variant={
                proposal.status === "PENDING"
                  ? "blue"
                  : proposal.status === "ACCEPTED"
                    ? "brand"
                    : "neutral"
              }
            >
              {proposalStatusLabels[proposal.status]}
            </Badge>
            {proposal.status !== "PENDING" && (
              <IconButton
                icon={closeIcon}
                size="small"
                aria-label={`${proposal.counterpartNickname}님에게 보낸 제안 지우기`}
                disabled={busyId === proposal.id}
                onClick={() => onHide(proposal.id)}
              />
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
