import { Link } from "react-router";
import forwardIcon from "../../../assets/icons/forward.svg";

type LinkCardProps = {
  to: string;
  title: string;
  description: string;
  state?: unknown;
  tone?: "default" | "accent";
};

// 제목, 설명, 오른쪽 화살표가 있는 눌러서 이동하는 카드입니다.
// 프로필 완성 배너(accent)와 '나와 맞는 플레이어' 카드(default)에 씁니다.
export function LinkCard({
  to,
  title,
  description,
  state,
  tone = "default",
}: LinkCardProps) {
  return (
    <Link
      to={to}
      state={state}
      className={`flex items-center justify-between gap-medium rounded-lg p-inset-large no-underline ${tone === "accent" ? "bg-secondary-inverse" : "bg-neutral-default"}`}
    >
      <span className="flex min-w-0 flex-col gap-micro">
        <span
          className={`${tone === "accent" ? "typography-label-l-bold" : "typography-headline-bold"} text-fg-neutral-default`}
        >
          {title}
        </span>
        <span className="typography-caption-r-regular break-keep text-fg-neutral-secondary">
          {description}
        </span>
      </span>
      <img src={forwardIcon} alt="" className="block size-6 shrink-0" />
    </Link>
  );
}
