import type { ReactNode } from "react";
import { Link } from "react-router";
import forwardIcon from "../../../assets/icons/forward-strong.svg";

type CourtInfoHeaderProps = {
  /** 맨 위 상태 배지. 예: <Badge>모집중</Badge> */
  badge: ReactNode;
  /** "장충 테니스장 3번 코트" */
  title: string;
  /** "11.14(토) 14:00 - 16:00, 단식" */
  schedule: string;
  /** 누르면 갈 매치 상세 경로 */
  detailPath: string;
};

// 내가 연 매치(MCH-02) 맨 위의 상태 배지, 코트 이름, 일정. 이름 줄을 누르면 매치 상세로 갑니다.
export function CourtInfoHeader({
  badge,
  title,
  schedule,
  detailPath,
}: CourtInfoHeaderProps) {
  return (
    <div className="flex flex-col gap-medium">
      {badge}
      <Link
        to={detailPath}
        className="flex items-start justify-between gap-medium no-underline"
      >
        <span className="flex min-w-0 flex-col gap-micro">
          <h2 className="typography-heading-bold m-0 truncate text-fg-neutral-default">
            {title}
          </h2>
          <span className="typography-label-l-medium truncate text-fg-neutral-secondary">
            {schedule}
          </span>
        </span>
        <img src={forwardIcon} alt="" className="block shrink-0" />
      </Link>
    </div>
  );
}
