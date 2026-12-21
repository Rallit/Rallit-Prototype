import { Link } from "react-router";
import forwardIcon from "../../../assets/icons/forward-strong-small.svg";
import type { MatchCard } from "@/apis/matches.types";
import { matchDetailPath } from "@/features/match/paths";
import { formatClockRange, formatShortDate } from "@/features/match/status";
import { courtTitle } from "@/features/match-manage/format";
import { matchFormatLabels } from "@/features/player/format";

type MatchSummaryBoxProps = {
  match: MatchCard;
};

// 신청 현황의 '매치 정보 >' 제목과 날짜·시간·장소·유형 상자입니다. 제목을 누르면 매치 상세로 갑니다.
export function MatchSummaryBox({ match }: MatchSummaryBoxProps) {
  const rows = [
    { label: "날짜", value: formatShortDate(match.startsAt) },
    { label: "시간", value: formatClockRange(match.startsAt, match.endsAt) },
    { label: "장소", value: courtTitle(match) },
    { label: "유형", value: matchFormatLabels[match.format] },
  ];

  return (
    <section className="flex flex-col gap-medium" aria-label="매치 정보">
      <Link
        to={matchDetailPath(match.id)}
        className="flex w-fit items-center gap-micro no-underline"
      >
        <h3 className="typography-headline-bold m-0 text-fg-neutral-default">
          매치 정보
        </h3>
        <img src={forwardIcon} alt="" className="block shrink-0" />
      </Link>
      <dl className="m-0 flex flex-col gap-medium rounded-md bg-neutral-weak p-inset-large">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center gap-large">
            <dt className="typography-label-r-medium shrink-0 text-fg-neutral-tertiary">
              {row.label}
            </dt>
            <dd className="typography-body-medium m-0 min-w-0 truncate text-fg-neutral-secondary">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
