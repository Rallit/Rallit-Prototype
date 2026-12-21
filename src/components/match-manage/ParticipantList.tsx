import { Link } from "react-router";
import type { MatchApplicant } from "@/apis/matchManage.types";
import { ApplicantListItem } from "@/design-system/ApplicantListItem";
import { applicantDescription } from "@/features/match-manage/format";
import { playerProfilePath } from "@/features/player/paths";

type ParticipantListProps = {
  /** 참가 확정된 사람(호스트 포함) */
  participants: MatchApplicant[];
};

// 내가 연 매치(MCH-02-01, 02-08)의 '참가자 N'. 줄을 누르면 그 사람의 프로필로 갑니다.
export function ParticipantList({ participants }: ParticipantListProps) {
  return (
    <section aria-label="참가자" className="flex flex-col gap-large">
      <h3 className="typography-headline-bold m-0 text-fg-neutral-default">
        참가자 {participants.length}
      </h3>
      <ul className="m-0 flex list-none flex-col gap-small p-0">
        {participants.map((participant) => (
          <li key={participant.userId}>
            <Link
              to={playerProfilePath(participant.userId)}
              className="block no-underline"
            >
              <ApplicantListItem
                name={participant.nickname}
                description={applicantDescription(participant)}
                badge={
                  participant.source === "HOST"
                    ? { label: "호스트", variant: "brand" }
                    : { label: "참가자", variant: "neutral" }
                }
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
