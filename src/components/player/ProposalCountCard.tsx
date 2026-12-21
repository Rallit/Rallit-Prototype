import { Link } from "react-router";
import forwardIcon from "../../../assets/icons/forward-black-small.svg";

type ProposalCountCardProps = {
  to: string;
  icon: string;
  label: string;
  count: number | null;
};

// 소셜 화면(PLY-01-01) '나의 제안'의 받은 제안·보낸 제안 카드입니다. 누르면 전체 목록으로 갑니다.
export function ProposalCountCard({
  to,
  icon,
  label,
  count,
}: ProposalCountCardProps) {
  return (
    <Link
      to={to}
      aria-label={count === null ? `${label} 보기` : `${label} ${count}건 보기`}
      className="box-border flex min-w-0 flex-1 flex-col gap-large rounded-md bg-neutral-default p-inset-large no-underline"
    >
      <span className="flex flex-col gap-medium">
        <span className="flex items-center justify-between">
          <span className="grid size-10 place-items-center rounded-md bg-neutral-weak">
            <img src={icon} alt="" className="block size-6" />
          </span>
          <img src={forwardIcon} alt="" className="block size-5" />
        </span>
        <span className="typography-label-r-bold text-fg-neutral-strong">
          {label}
        </span>
      </span>
      <span className="flex items-end gap-micro">
        <span className="typography-label-l-bold text-fg-neutral-strong">
          {count ?? "-"}
        </span>
        <span className="typography-caption-r-bold text-fg-neutral-tertiary">
          건
        </span>
      </span>
    </Link>
  );
}
