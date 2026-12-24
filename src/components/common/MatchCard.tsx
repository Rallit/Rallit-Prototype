import type { ReactNode } from "react";
import { Link } from "react-router";
import courtPlaceholder from "../../../assets/images/court-placeholder.png";
import { Divider } from "@/design-system/Divider";

type MatchCardProps = {
  /** "12.23 (토) 14시" */
  dateLabel: string;
  courtName: string;
  /** 조건 줄. 예: ["혼합복식", "NTRP 2.0 이상"]. 사이에 세로 구분선이 들어갑니다. */
  details: string[];
  /** 사진 위 가격 칩. 예: "20,000원". 없으면 칩을 숨깁니다. */
  priceLabel?: string;
  /** 위쪽 배지 줄. 예: <Badge>모집중 2/4</Badge> */
  badges?: ReactNode;
  imageSrc?: string | null;
  /** 있으면 카드 전체가 링크가 됩니다. */
  to?: string;
  onClick?: () => void;
  /** 오른쪽 끝에 붙일 것(더보기 버튼 등). */
  trailing?: ReactNode;
  className?: string;
};

// Figma MatchCard(3154:18726)입니다. 홈 목록, 매치 현황, 지난 매치에서 함께 씁니다.
export function MatchCard({
  dateLabel,
  courtName,
  details,
  priceLabel,
  badges,
  imageSrc,
  to,
  onClick,
  trailing,
  className,
}: MatchCardProps) {
  const body = (
    <>
      <div
        className="relative box-border flex size-28 shrink-0 items-end justify-end overflow-hidden rounded-sm p-inset-micro"
        aria-hidden="true"
      >
        <img
          src={imageSrc || courtPlaceholder}
          alt=""
          className="absolute inset-0 block size-full object-cover"
        />
        {priceLabel && (
          <span className="typography-label-r-medium relative rounded-sm bg-layer-overlay px-inset-small py-inset-micro text-fg-neutral-inverse">
            {priceLabel}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between self-stretch">
        <div className="flex flex-col gap-small">
          {badges && (
            <div className="flex min-h-[26px] flex-wrap items-center gap-micro">
              {badges}
            </div>
          )}
          <div className="flex flex-col">
            <strong className="typography-label-l-bold truncate text-fg-neutral-default">
              {dateLabel}
            </strong>
            <span className="typography-label-r-medium truncate text-fg-neutral-default">
              {courtName}
            </span>
          </div>
        </div>
        {details.length > 0 && (
          <div className="flex min-w-0 items-center gap-micro">
            {details.map((detail, index) => (
              <span
                key={detail}
                className="flex min-w-0 items-center gap-micro"
              >
                {index > 0 && (
                  <Divider
                    orientation="vertical"
                    length={16}
                    className="h-3!"
                  />
                )}
                <span className="typography-label-r-medium truncate text-fg-neutral-tertiary">
                  {detail}
                </span>
              </span>
            ))}
          </div>
        )}
      </div>
      {trailing}
    </>
  );
  const classes = [
    "box-border flex h-32 w-full items-center gap-medium rounded-lg bg-neutral-default p-inset-small text-left no-underline",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (to) {
    return (
      <Link to={to} className={classes} onClick={onClick}>
        {body}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        className={`${classes} cursor-pointer appearance-none border-0`}
        onClick={onClick}
      >
        {body}
      </button>
    );
  }

  return <div className={classes}>{body}</div>;
}
