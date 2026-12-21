import type { ReactNode } from "react";
import forwardIcon from "../../../assets/icons/forward-secondary.svg";

type SettingRowProps = {
  icon: string;
  label: string;
  /** > 아이콘을 붙입니다. (Figma: 문의하기만 없음) */
  showForward?: boolean;
  /** 누르면 할 일. 없으면 줄이 버튼이 아니고 trailing만 동작합니다. */
  onClick?: () => void;
  /** 오른쪽 끝(스위치 등). showForward 대신 씁니다. */
  trailing?: ReactNode;
  labelId?: string;
  /** 이름 아래 설명. 예: 경기 제안 받기 */
  description?: string;
  descriptionId?: string;
};

// 설정(MY-01-04)의 한 줄: [아이콘] 이름 ... >
export function SettingRow({
  icon,
  label,
  showForward = false,
  onClick,
  trailing,
  labelId,
  description,
  descriptionId,
}: SettingRowProps) {
  const body = (
    <>
      <span className="flex min-w-0 items-center gap-medium">
        <img src={icon} alt="" className="block size-6 shrink-0" />
        <span className="flex min-w-0 flex-col">
          <span
            id={labelId}
            className="typography-body-regular truncate text-fg-neutral-default"
          >
            {label}
          </span>
          {description && (
            <span
              id={descriptionId}
              className="typography-caption-r-regular break-keep text-fg-neutral-tertiary"
            >
              {description}
            </span>
          )}
        </span>
      </span>
      {trailing ??
        (showForward && (
          <img src={forwardIcon} alt="" className="block size-5 shrink-0" />
        ))}
    </>
  );
  const classes =
    "box-border flex min-h-12 w-full items-center justify-between gap-medium py-inset-medium text-left";

  if (onClick) {
    return (
      <button
        type="button"
        className={`${classes} cursor-pointer appearance-none border-0 bg-transparent px-0`}
        onClick={onClick}
      >
        {body}
      </button>
    );
  }
  return <div className={classes}>{body}</div>;
}
