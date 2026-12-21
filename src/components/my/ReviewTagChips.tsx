type ReviewTagChipsProps = {
  /** 많이 받은 순으로 정렬한 후기 문구 */
  labels: string[];
};

// 받은 후기 태그(MY-01-06). Figma는 FilterChip 모양이지만 누르는 기능이 없어 글자로만 둡니다.
export function ReviewTagChips({ labels }: ReviewTagChipsProps) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-small p-0">
      {labels.map((label) => (
        <li
          key={label}
          className="typography-label-r-medium box-border inline-flex h-[38px] min-w-[52px] items-center justify-center rounded-pill bg-neutral-default px-inset-medium py-inset-small whitespace-nowrap text-fg-neutral-secondary inset-ring inset-ring-stroke-neutral-default"
        >
          {label}
        </li>
      ))}
    </ul>
  );
}
