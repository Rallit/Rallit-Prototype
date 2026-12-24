import { Link } from "react-router";
import type { MatchProposal } from "@/apis/proposals.types";
import { ApplicantListItem } from "@/design-system/ApplicantListItem";
import {
  proposalStatusBadges,
  sentProposalDescription,
  shownStatus,
} from "@/features/social/format";

type SentProposalListProps = {
  proposals: MatchProposal[];
  now: number;
  profilePath: (userId: string) => string;
};

// 보낸 제안 목록(PLY-01-04)의 흰 카드입니다. 한 줄을 누르면 받는 사람의 프로필로 갑니다.
export function SentProposalList({
  proposals,
  now,
  profilePath,
}: SentProposalListProps) {
  return (
    <ul className="m-0 flex list-none flex-col gap-medium rounded-lg bg-neutral-default px-inset-medium py-inset-large">
      {proposals.map((proposal) => {
        const badge = proposalStatusBadges[shownStatus(proposal, now)];
        return (
          <li key={proposal.id}>
            <Link
              to={profilePath(proposal.counterpartId)}
              aria-label={`${proposal.counterpartNickname} 프로필 보기, ${badge.label}`}
              className="block no-underline"
            >
              <ApplicantListItem
                name={proposal.counterpartNickname}
                description={sentProposalDescription(proposal)}
                badge={badge}
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
