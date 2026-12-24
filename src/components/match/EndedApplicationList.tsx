import { Link } from "react-router";
import type { MyMatch } from "@/apis/matches.types";
import { matchProgressPath } from "@/features/match/paths";
import { endedApplicationLabel } from "@/features/match/status";
import { formatMatchDateTime } from "@/features/player/format";

type EndedApplicationListProps = {
  matches: MyMatch[];
};

// 참여 대기 전체보기(MCH-01-02)의 '만료된 신청 N': 거절, 만료, 취소된 신청을 7일 동안 보여 줍니다.
// 줄을 누르면 그 신청의 신청 현황으로 갑니다. 누르는 동안 둥근 배경이 깔립니다.
export function EndedApplicationList({ matches }: EndedApplicationListProps) {
  return (
    <section aria-label="만료된 신청" className="flex flex-col gap-medium">
      <h2 className="typography-heading-bold m-0 text-fg-neutral-strong">
        만료된 신청 {matches.length}
      </h2>
      <div className="flex flex-col gap-micro">
        <ul className="m-0 flex list-none flex-col gap-micro rounded-lg bg-neutral-default px-inset-large py-inset-medium">
          {matches.map((match) => (
            <li key={match.id}>
              <Link
                to={matchProgressPath(match.id)}
                className="flex min-w-0 items-center gap-small rounded-sm py-inset-small no-underline state-overlay hover:state-overlay-hover active:state-overlay-hover"
              >
                <span className="typography-body-medium shrink-0 text-fg-neutral-default">
                  {formatMatchDateTime(match.startsAt)}
                </span>
                <span className="typography-label-r-medium min-w-0 flex-1 truncate text-fg-neutral-tertiary">
                  {match.courtName}
                </span>
                <span className="typography-label-r-medium shrink-0 text-fg-brand-strong">
                  {endedApplicationLabel(match)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="typography-caption-r-regular m-0 text-fg-neutral-tertiary">
          끝난 신청은 7일 뒤 목록에서 사라져요
        </p>
      </div>
    </section>
  );
}
