import { rankDelta } from "@/features/ranking/period";

type RankChangeProps = {
  /** 지난 기간 같은 시점 대비 순위 변동. 양수면 올라감, null이면 비교할 순위 없음 */
  change: number | null;
  /** 글자 크기(typography-*). 기본은 순위표의 caption-r-medium */
  className?: string;
};

// 순위 변동 표시(PLY-05-01): 올라가면 파란 ▲, 내려가면 회색 ▼, 그대로이거나 비교할 순위가 없으면 회색 –.
export function RankChange({
  change,
  className = "typography-caption-r-medium",
}: RankChangeProps) {
  const { label, direction } = rankDelta(change);
  const color =
    direction === "up" ? "text-fg-accent-default" : "text-fg-neutral-tertiary";
  const description =
    change === null
      ? "지난 기간 순위 없음"
      : direction === "none"
        ? "순위 변동 없음"
        : `${Math.abs(change)}계단 ${direction === "up" ? "올라감" : "내려감"}`;

  return (
    <span className={`${className} ${color}`}>
      <span aria-hidden="true">{label}</span>
      <span className="sr-only">{description}</span>
    </span>
  );
}
