import type { ReviewTag } from "@/apis/players.types";
import { reviewTagLabels } from "@/features/player/format";

type ReviewTagListProps = {
  /** 많이 받은 순서로 정렬한 [태그, 횟수] */
  tags: [ReviewTag, number][];
  showCounts: boolean;
};

// 함께 친 사람 후기 태그입니다. 전체 보기에서는 받은 횟수도 보여 줍니다.
export function ReviewTagList({ tags, showCounts }: ReviewTagListProps) {
  if (tags.length === 0) {
    return (
      <p className="typography-body-regular m-0 py-inset-medium text-fg-neutral-tertiary">
        아직 받은 후기가 없어요
      </p>
    );
  }

  return (
    <ul className="m-0 flex list-none flex-wrap gap-small p-0">
      {tags.map(([tag, count]) => (
        <li
          key={tag}
          className="typography-label-r-medium rounded-pill bg-neutral-weak px-inset-medium py-inset-small text-fg-neutral-secondary"
        >
          {reviewTagLabels[tag]}
          {showCounts && (
            <span className="ml-unit-4 text-fg-neutral-tertiary">{count}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
