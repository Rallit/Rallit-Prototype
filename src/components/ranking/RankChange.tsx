type RankChangeProps = {
  /** 지난 기간 같은 시점 대비 순위 변동. 양수면 올라감, null이면 처음 */
  change: number | null;
};

// 순위 변동 표시: 올라가면 파란 ▲, 내려가면 회색 ▼, 같으면 –, 지난 기간 기록이 없으면 NEW.
export function RankChange({ change }: RankChangeProps) {
  if (change === null) {
    return (
      <span className="typography-caption-r-bold text-fg-accent-default">
        NEW
      </span>
    );
  }
  if (change === 0) {
    return (
      <span
        className="typography-caption-r-medium text-fg-neutral-tertiary"
        aria-label="순위 변동 없음"
      >
        –
      </span>
    );
  }
  const up = change > 0;
  return (
    <span
      className={`typography-caption-r-medium ${up ? "text-fg-accent-default" : "text-fg-neutral-tertiary"}`}
      aria-label={`지난 기간 같은 시점보다 ${Math.abs(change)}계단 ${up ? "올라감" : "내려감"}`}
    >
      {up ? "▲" : "▼"}
      {Math.abs(change)}
    </span>
  );
}
