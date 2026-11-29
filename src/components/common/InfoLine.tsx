type InfoLineProps = {
  items: string[];
  tone?: "secondary" | "tertiary";
  className?: string;
};

// "11.30 (토) 10시 | 단식"처럼 짧은 정보를 세로 구분선으로 잇습니다.
export function InfoLine({
  items,
  tone = "secondary",
  className,
}: InfoLineProps) {
  return (
    <p
      className={[
        "typography-caption-r-regular m-0 flex min-w-0 items-center gap-small",
        tone === "secondary"
          ? "text-fg-neutral-secondary"
          : "text-fg-neutral-tertiary",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {items.map((item, index) => (
        <span
          key={`${index}-${item}`}
          className="flex min-w-0 items-center gap-small"
        >
          {index > 0 && (
            <span
              aria-hidden="true"
              className="block h-3 w-px shrink-0 bg-stroke-neutral-default"
            />
          )}
          <span className="truncate">{item}</span>
        </span>
      ))}
    </p>
  );
}
