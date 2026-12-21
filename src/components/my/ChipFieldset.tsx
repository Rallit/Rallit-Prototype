import type { ReactNode } from "react";
import { SelectionChip } from "@/design-system/SelectionChip";

type ChipFieldsetProps<T extends string> = {
  legend: string;
  options: readonly { value: T; label: string }[];
  isSelected: (value: T) => boolean;
  onToggle: (value: T) => void;
  /** 칩 아래에 붙일 것(동성만 체크박스 등) */
  children?: ReactNode;
};

// 프로필 수정(MY-01-03)의 '이름 + 선택 칩 묶음' 한 칸입니다.
export function ChipFieldset<T extends string>({
  legend,
  options,
  isSelected,
  onToggle,
  children,
}: ChipFieldsetProps<T>) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="typography-label-r-medium p-0 text-fg-neutral-secondary">
        {legend}
      </legend>
      <div className="mt-medium flex flex-wrap gap-small">
        {options.map((option) => (
          <SelectionChip
            key={option.value}
            label={option.label}
            className="h-[38px]!"
            selected={isSelected(option.value)}
            onClick={() => onToggle(option.value)}
          />
        ))}
      </div>
      {children}
    </fieldset>
  );
}
