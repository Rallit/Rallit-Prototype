import { Link } from "react-router";
import locationIcon from "../../../assets/icons/location.svg";
import type { MatchProposal } from "@/apis/proposals.types";
import { Badge } from "@/design-system/Badge";
import { Divider } from "@/design-system/Divider";
import { Profile } from "@/design-system/Profile";
import { matchFormatLabels } from "@/features/player/format";
import {
  amPmDateTime,
  feePerPersonLabel,
  proposalClosesAt,
  remainingTime,
} from "@/features/social/format";

type ReceivedProposalCardProps = {
  proposal: MatchProposal;
  to: string;
  /** 상세로 넘길 경로 상태 */
  linkState?: unknown;
  now: number;
};

/** 겹쳐 보여 줄 참가자 사진 수. 나머지는 "+N"으로 보여 줍니다. */
const VISIBLE_AVATARS = 2;

// 받은 제안 목록(PLY-01-03)의 카드 한 장입니다. 누르면 받은 제안 상세(PLY-03-01)로 갑니다.
// 남은 시간은 1시간 미만이면 빨강, 그 이상이면 파랑입니다.
export function ReceivedProposalCard({
  proposal,
  to,
  linkState,
  now,
}: ReceivedProposalCardProps) {
  const remaining = remainingTime(proposalClosesAt(proposal), now);
  const avatars = proposal.participants.slice(0, VISIBLE_AVATARS);
  const hidden = proposal.participants.length - avatars.length;
  const details = [
    matchFormatLabels[proposal.format],
    feePerPersonLabel(proposal.feePerPerson),
  ];

  return (
    <Link
      to={to}
      state={linkState}
      className="box-border flex flex-col gap-large rounded-lg bg-neutral-default p-inset-large no-underline"
    >
      <div className="flex items-center justify-between gap-small">
        <div className="flex min-w-0 items-center gap-medium">
          <Profile size="S" />
          <div className="flex min-w-0 flex-col">
            <strong className="typography-label-r-bold truncate text-fg-neutral-secondary">
              {proposal.counterpartNickname}
            </strong>
            <span className="typography-caption-r-medium truncate text-fg-neutral-tertiary">
              {amPmDateTime(proposal.startsAt)}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-small">
          <span
            className={`typography-label-r-regular ${remaining.urgent ? "text-fg-accent-assistive" : "text-fg-accent-default"}`}
          >
            {remaining.label}
          </span>
          {proposal.matchType === "RANKING" && (
            <Badge variant="blue">랭킹</Badge>
          )}
        </div>
      </div>

      {proposal.message && (
        <p className="typography-label-r-regular m-0 break-keep text-fg-neutral-default">
          {proposal.message}
        </p>
      )}

      <div className="flex items-center gap-small">
        <div className="flex min-w-0 items-center gap-small">
          <span className="flex min-w-0 items-center gap-micro">
            <img src={locationIcon} alt="" className="block size-4 shrink-0" />
            <span className="typography-caption-r-medium truncate text-fg-neutral-secondary">
              {proposal.courtName}
            </span>
          </span>
          {details.map((detail) => (
            <span key={detail} className="flex shrink-0 items-center gap-small">
              <Divider orientation="vertical" length={16} className="h-3!" />
              <span className="typography-caption-r-medium text-fg-neutral-secondary">
                {detail}
              </span>
            </span>
          ))}
        </div>
        <Divider orientation="vertical" length={16} className="h-3!" />
        <span className="flex shrink-0 items-center gap-micro">
          <span className="sr-only">
            참가자 {proposal.participants.length}명
          </span>
          <span className="flex" aria-hidden="true">
            {avatars.map((participant, index) => (
              <span
                key={participant.userId}
                className={`box-border block size-5 rounded-pill border-[0.5px] border-solid border-stroke-brand-focus bg-neutral-weak ${index > 0 ? "-ml-2" : ""}`}
              />
            ))}
          </span>
          {hidden > 0 && (
            <span
              aria-hidden="true"
              className="typography-caption-r-medium text-fg-neutral-tertiary"
            >
              +{hidden}
            </span>
          )}
        </span>
      </div>
    </Link>
  );
}
