import type { MatchCard } from "@/apis/matches.types";
import { MatchInfoCard } from "@/components/match/MatchInfoCard";
import { ActionButton } from "@/design-system/ActionButton";
import { Badge } from "@/design-system/Badge";
import { matchBadgeLabel } from "@/features/match/status";

type MyMatchPickerProps = {
  matches: MatchCard[];
  selectedId: string | null;
  onSelect: (matchId: string) => void;
  /** 고를 매치가 없을 때 '새로 입력'으로 바꿉니다. */
  onSwitchToNew: () => void;
};

// 경기 제안 시트의 '내가 연 매치에서 고르기'. 내가 호스트인 모집 중 매치에서 하나를 고릅니다.
export function MyMatchPicker({
  matches,
  selectedId,
  onSelect,
  onSwitchToNew,
}: MyMatchPickerProps) {
  if (matches.length === 0) {
    return (
      <div className="flex flex-col items-center gap-small rounded-lg border border-solid border-stroke-neutral-default px-inset-large py-inset-extra-large text-center">
        <p className="typography-label-l-bold m-0 text-fg-neutral-default">
          내가 연 모집 중 매치가 없어요
        </p>
        <p className="typography-caption-r-regular m-0 break-keep text-fg-neutral-tertiary">
          일시와 코트를 새로 입력해서 제안할 수 있어요
        </p>
        <ActionButton
          variant="tertiary"
          className="mt-inset-small"
          onClick={onSwitchToNew}
        >
          새로 입력하기
        </ActionButton>
      </div>
    );
  }

  return (
    <ul
      role="radiogroup"
      aria-label="내가 연 매치"
      className="m-0 flex list-none flex-col gap-small p-0"
    >
      {matches.map((match) => {
        const selected = match.id === selectedId;
        return (
          <li key={match.id}>
            <button
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onSelect(match.id)}
              className={`box-border w-full cursor-pointer appearance-none rounded-lg border border-solid bg-neutral-default p-inset-medium text-start ${selected ? "border-stroke-brand-focus inset-ring inset-ring-stroke-brand-focus" : "border-stroke-neutral-default"}`}
            >
              <MatchInfoCard
                match={match}
                leadingBadge={
                  <Badge variant="brand">{matchBadgeLabel(match)}</Badge>
                }
              />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
