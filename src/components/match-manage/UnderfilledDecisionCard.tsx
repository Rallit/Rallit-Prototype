import { useEffect, useRef } from "react";
import { ActionButton } from "@/design-system/ActionButton";
import { SelectionChip } from "@/design-system/SelectionChip";
import type { UnderfilledChoice } from "@/features/match-manage/underfilled";

type UnderfilledDecisionCardProps = {
  options: { value: UnderfilledChoice; label: string }[];
  value: UnderfilledChoice;
  onChange: (value: UnderfilledChoice) => void;
  onDecide: () => void;
  busy: boolean;
};

// 인원 미달(MCH-02-06)일 때 나오는 후속 조치 카드. 왼쪽 위에서 커지며 나타납니다.
export function UnderfilledDecisionCard({
  options,
  value,
  onChange,
  onDecide,
  busy,
}: UnderfilledDecisionCardProps) {
  const cardRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const card = cardRef.current;
    if (!card || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const animation = card.animate(
      [
        { transform: "scale(0.5)", opacity: 0 },
        { transform: "scale(1)", opacity: 1 },
      ],
      { duration: 300, easing: "cubic-bezier(0.2, 0, 0, 1)" },
    );
    return () => animation.cancel();
  }, []);

  return (
    <section
      ref={cardRef}
      aria-label="인원 미달 후속 조치"
      className="flex origin-top-left flex-col gap-medium rounded-lg bg-neutral-default px-inset-large-plus py-inset-extra-large shadow-toast"
    >
      <div className="flex flex-col gap-micro">
        <h3 className="typography-heading-bold m-0 text-fg-neutral-default">
          인원이 모이지 않았어요
          <br />
          어떻게 할까요?
        </h3>
        <p className="typography-body-medium m-0 break-keep text-fg-neutral-tertiary">
          별도 선택이 없으면 모집이 자동 연장됩니다
        </p>
      </div>
      <div
        role="group"
        aria-label="후속 조치"
        className="flex flex-wrap gap-small"
      >
        {options.map((option) => (
          <SelectionChip
            key={option.value}
            label={option.label}
            selected={value === option.value}
            disabled={busy}
            onClick={() => onChange(option.value)}
          />
        ))}
      </div>
      <ActionButton
        variant="tertiary"
        size="M"
        fullWidth
        disabled={busy}
        onClick={onDecide}
      >
        결정
      </ActionButton>
    </section>
  );
}
