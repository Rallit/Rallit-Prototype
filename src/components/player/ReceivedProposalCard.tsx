import type { MatchProposal } from "@/apis/proposals.types";
import { InfoLine } from "@/components/common/InfoLine";
import { ActionButton } from "@/design-system/ActionButton";
import { Badge } from "@/design-system/Badge";
import { Profile } from "@/design-system/Profile";
import {
  formatDday,
  formatMatchDateTime,
  formatWon,
  matchFormatLabels,
} from "@/features/player/format";

type ReceivedProposalCardProps = {
  proposal: MatchProposal;
  busy: boolean;
  onOpen: () => void;
  onReject: () => void;
  onAccept: () => void;
};

// 소셜 화면의 받은 제안 카드입니다. 카드를 누르면 받은 제안 상세로 갑니다.
// 오른쪽 위 배지는 응답 기한까지 남은 날(D-1)입니다.
export function ReceivedProposalCard({
  proposal,
  busy,
  onOpen,
  onReject,
  onAccept,
}: ReceivedProposalCardProps) {
  return (
    <article className="flex flex-col gap-medium rounded-lg bg-neutral-default p-inset-large">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${proposal.counterpartNickname}님이 보낸 제안 보기`}
        className="flex cursor-pointer appearance-none items-center gap-medium border-0 bg-transparent p-0 text-start"
      >
        <Profile size="S" />
        <span className="flex min-w-0 flex-1 flex-col gap-unit-4">
          <span className="typography-label-l-medium truncate text-fg-neutral-default">
            {proposal.counterpartNickname}
          </span>
          <InfoLine
            items={[
              formatMatchDateTime(proposal.startsAt),
              matchFormatLabels[proposal.format],
            ]}
          />
          <InfoLine
            items={[
              proposal.courtName,
              `1인 ${formatWon(proposal.feePerPerson)}`,
            ]}
          />
        </span>
        <Badge variant="blue">{formatDday(proposal.respondBy)}</Badge>
      </button>
      <div className="grid grid-cols-2 gap-small">
        <ActionButton
          variant="tertiary"
          fullWidth
          disabled={busy}
          onClick={onReject}
          aria-label={`${proposal.counterpartNickname}님 제안 거절`}
        >
          거절
        </ActionButton>
        <ActionButton
          fullWidth
          disabled={busy}
          onClick={onAccept}
          aria-label={`${proposal.counterpartNickname}님 제안 수락`}
        >
          수락
        </ActionButton>
      </div>
    </article>
  );
}
