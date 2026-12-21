import type { MouseEvent } from "react";
import { Link } from "react-router";
import participantIcon from "../../../assets/icons/match-participant.svg";
import type { MatchParticipant } from "@/apis/home.types";
import { ProfileCard } from "@/design-system/ProfileCard";
import { formatCareer, formatNtrp } from "@/features/player/format";
import { playerProfilePath } from "@/features/player/paths";
import { useHorizontalMouseDrag } from "@/hooks/useHorizontalMouseDrag";

type ParticipantListProps = {
  participants: MatchParticipant[];
  capacity: number;
};

// 참가가 확정된 사람(호스트 먼저)을 가로로 넘겨 봅니다. 카드를 누르면 그 사람의 프로필로 갑니다.
export function ParticipantList({
  participants,
  capacity,
}: ParticipantListProps) {
  const drag = useHorizontalMouseDrag();

  // 마우스로 끌어 넘긴 뒤의 클릭은 막습니다. 훅이 전파만 막으므로 링크 이동도 함께 막습니다.
  function blockClickAfterDrag(event: MouseEvent<HTMLDivElement>) {
    drag.onClickCapture(event);
    if (event.isPropagationStopped()) event.preventDefault();
  }

  return (
    <section
      aria-labelledby="match-participants-title"
      className="flex flex-col gap-medium"
    >
      <div className="flex items-center justify-between">
        <h3
          id="match-participants-title"
          className="typography-headline-bold m-0 text-fg-neutral-default"
        >
          참가자 정보
        </h3>
        <p
          aria-label={`참가자 ${participants.length}명, 정원 ${capacity}명`}
          className="typography-label-r-medium m-0 flex items-center gap-micro text-fg-neutral-subtle"
        >
          <img src={participantIcon} alt="" className="block" />
          {participants.length}/{capacity}
        </p>
      </div>
      {participants.length > 0 && (
        <div
          {...drag}
          onClickCapture={blockClickAfterDrag}
          className="-mx-unit-16 flex gap-small overflow-x-auto px-unit-16 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {participants.map((participant) => (
            <Link
              key={participant.userId}
              to={playerProfilePath(participant.userId)}
              aria-label={`${participant.nickname}${participant.isHost ? ", 호스트" : ""}, 구력 ${formatCareer(participant.tennisStartedOn)}, NTRP ${formatNtrp(participant.ntrp)}, 프로필 보기`}
              draggable={false}
              className="block shrink-0 rounded-md text-inherit no-underline"
            >
              <ProfileCard
                name={participant.nickname}
                badge={participant.isHost ? "호스트" : undefined}
                details={[
                  {
                    label: "구력",
                    value: formatCareer(participant.tennisStartedOn),
                  },
                  { label: "NTRP", value: formatNtrp(participant.ntrp) },
                ]}
              />
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
