import { Link } from "react-router";
import forwardIcon from "../../../assets/icons/forward-large.svg";
import { Divider } from "@/design-system/Divider";

type ResultBannerProps = {
  /** "11월 27일(토) 14:00-16:00" */
  dateLabel: string;
  courtName: string;
  /** 호스트 닉네임. 아직 모르면 null */
  hostNickname: string | null;
  to: string;
};

// 홈 위쪽의 결과 입력 배너(Figma 'finished' 3154:18732)입니다. 결과를 입력할 지난 경기가 있을 때만 보입니다.
export function ResultBanner({
  dateLabel,
  courtName,
  hostNickname,
  to,
}: ResultBannerProps) {
  return (
    <Link
      to={to}
      className="box-border flex w-full flex-col gap-micro rounded-lg bg-neutral-default p-inset-medium text-left no-underline"
    >
      <span className="typography-caption-r-regular text-fg-brand-strong">
        경기를 마치셨나요?
      </span>
      <span className="flex w-full items-center gap-small">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="typography-body-medium truncate text-fg-neutral-default">
            {dateLabel}
          </span>
          <span className="flex min-w-0 items-center gap-micro">
            <span className="typography-label-r-regular truncate text-fg-neutral-secondary">
              {courtName}
            </span>
            {hostNickname && (
              <>
                <Divider orientation="vertical" length={16} className="h-3!" />
                <span className="typography-label-r-regular truncate text-fg-neutral-secondary">
                  {hostNickname} 호스트
                </span>
              </>
            )}
          </span>
        </span>
        <img src={forwardIcon} alt="" className="block shrink-0" />
      </span>
    </Link>
  );
}
