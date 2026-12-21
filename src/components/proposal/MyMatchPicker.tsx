import type { MatchCard as MatchCardData } from "@/apis/matches.types";
import { MatchCard } from "@/components/common/MatchCard";
import { ActionButton } from "@/design-system/ActionButton";
import { Badge } from "@/design-system/Badge";
import { myMatchCardLabels } from "@/features/social/propose";

type MyMatchPickerProps = {
  matches: MatchCardData[];
  selectedId: string | null;
  onSelect: (matchId: string) => void;
  /** 고를 매치가 없을 때 '새로 입력'으로 바꿉니다. */
  onSwitchToNew: () => void;
};

// 매치 제안의 '내가 연 매치에서 고르기'(PLY-02-02). 내가 호스트인 모집 중 매치 카드에서 하나를 고릅니다.
// 고른 카드는 연두 테두리로 표시합니다.
export function MyMatchPicker({
  matches,
  selectedId,
  onSelect,
  onSwitchToNew,
}: MyMatchPickerProps) {
  if (matches.length === 0) {
    return (
      <div className="flex flex-col items-center gap-small rounded-lg border border-solid border-stroke-neutral-weak px-inset-large py-inset-extra-large text-center">
        <p className="typography-label-l-bold m-0 text-fg-neutral-default">
          제안할 수 있는 내 매치가 없어요
        </p>
        <p className="typography-caption-r-regular m-0 break-keep text-fg-neutral-tertiary">
          자리가 남았고 모집 마감 전이며 시작까지 1시간 넘게 남은 매치만 고를 수
          있어요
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
      className="m-0 flex list-none flex-col gap-medium p-0"
    >
      {matches.map((match) => {
        const selected = match.id === selectedId;
        const labels = myMatchCardLabels(match);
        return (
          <li key={match.id}>
            <button
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${labels.dateLabel} ${match.courtName}`}
              onClick={() => onSelect(match.id)}
              className="block w-full cursor-pointer appearance-none rounded-lg border-0 bg-transparent p-0 text-left"
            >
              <MatchCard
                dateLabel={labels.dateLabel}
                courtName={match.courtName}
                details={labels.details}
                priceLabel={labels.priceLabel}
                badges={
                  <>
                    <Badge variant="brand">{labels.recruitLabel}</Badge>
                    <Badge variant="blue">{match.courtDistrict}</Badge>
                  </>
                }
                className={`h-[130px]! border border-solid ${selected ? "border-stroke-brand-focus" : "border-stroke-neutral-weak"}`}
              />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
