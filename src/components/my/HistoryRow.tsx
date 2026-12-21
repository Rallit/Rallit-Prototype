import { Link } from "react-router";
import { Divider } from "@/design-system/Divider";

type HistoryRowProps = {
  courtName: string;
  /** "2026.10.25(토)" */
  dateLabel: string;
  /** "복식" */
  formatLabel: string;
  /** 오른쪽 상태. 예: 완료, 취소, 진행중 */
  statusLabel: string;
  /** 취소처럼 흐리게 보여 줄 상태 */
  muted?: boolean;
  to: string;
};

// 마이 메인(MY-01-01) 지난 매치·호스팅한 매치 카드의 한 줄입니다.
export function HistoryRow({
  courtName,
  dateLabel,
  formatLabel,
  statusLabel,
  muted = false,
  to,
}: HistoryRowProps) {
  return (
    <Link
      to={to}
      className="flex items-center justify-between gap-medium py-inset-small no-underline"
    >
      <span className="flex min-w-0 flex-col">
        <span className="typography-body-medium truncate text-fg-neutral-default">
          {courtName}
        </span>
        <span className="flex min-w-0 items-center gap-small">
          <span className="typography-label-r-regular truncate text-fg-neutral-secondary">
            {dateLabel}
          </span>
          <Divider orientation="vertical" length={16} />
          <span className="typography-label-r-regular shrink-0 text-fg-neutral-secondary">
            {formatLabel}
          </span>
        </span>
      </span>
      <span
        className={`typography-label-r-medium shrink-0 ${muted ? "text-fg-neutral-tertiary" : "text-fg-neutral-secondary"}`}
      >
        {statusLabel}
      </span>
    </Link>
  );
}
