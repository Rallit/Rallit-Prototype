type PlayerInfoSummaryProps = {
  items: { label: string; value: string }[];
};

// 플레이어 프로필의 구력 · NTRP · 활동 지역 · 선호 시간 요약 칸입니다(4칸).
export function PlayerInfoSummary({ items }: PlayerInfoSummaryProps) {
  return (
    <dl className="m-0 grid grid-cols-4 rounded-md bg-neutral-weak px-inset-small py-inset-large">
      {items.map(({ label, value }) => (
        <div
          key={label}
          className="flex min-w-0 flex-col items-center gap-micro"
        >
          <dt className="typography-caption-r-medium text-fg-neutral-tertiary">
            {label}
          </dt>
          <dd className="typography-label-r-bold m-0 max-w-full truncate text-fg-neutral-default">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
