import { Link } from "react-router";
import forwardIcon from "../../../assets/icons/forward-tertiary.svg";

type SectionTitleProps = {
  title: string;
  /** 제목 옆 숫자. 예: 지난 매치 32 */
  count?: number;
  /** 제목 앞 아이콘(24) */
  icon?: string;
  /** 있으면 줄 전체가 링크가 되고 오른쪽에 > 아이콘이 붙습니다. */
  to?: string;
  /** 시트를 여는 줄처럼 경로가 없을 때 to 대신 씁니다. */
  onClick?: () => void;
};

// 마이 카드의 제목 줄: [아이콘] 제목 숫자 ... >
export function SectionTitle({
  title,
  count,
  icon,
  to,
  onClick,
}: SectionTitleProps) {
  const body = (
    <>
      <span className="flex min-w-0 items-center gap-micro">
        {icon && <img src={icon} alt="" className="block size-6 shrink-0" />}
        <span className="typography-body-bold truncate text-fg-neutral-default">
          {title}
        </span>
        {count !== undefined && (
          <span className="typography-body-bold text-fg-neutral-default">
            {count}
          </span>
        )}
      </span>
      {(to || onClick) && (
        <img src={forwardIcon} alt="" className="block size-5 shrink-0" />
      )}
    </>
  );
  const pressable =
    "-my-2.5 flex min-h-11 items-center justify-between gap-small";

  if (to) {
    return (
      <Link to={to} className={`${pressable} no-underline`}>
        {body}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${pressable} w-full cursor-pointer appearance-none border-0 bg-transparent p-0 text-left`}
      >
        {body}
      </button>
    );
  }
  return (
    <h2 className="m-0 flex items-center justify-between gap-small">{body}</h2>
  );
}
