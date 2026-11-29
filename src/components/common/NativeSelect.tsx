import type { ComponentProps } from "react";
import downIcon from "../../../assets/icons/chevron-down.svg";

type NativeSelectProps = Omit<ComponentProps<"select">, "children"> & {
  options: readonly { value: string; label: string }[];
};

// 기기 기본 선택창을 쓰는 드롭다운입니다(휴대폰에서는 휠 선택). 시작·종료 시각처럼 선택지가 많을 때 씁니다.
// 모양은 디자인 시스템 Select와 맞췄습니다.
export function NativeSelect({
  options,
  className,
  ...props
}: NativeSelectProps) {
  return (
    <span
      className={["relative block min-w-0", className]
        .filter(Boolean)
        .join(" ")}
    >
      <select
        {...props}
        className="typography-body-medium box-border h-[52px] w-full min-w-0 cursor-pointer appearance-none rounded-md border border-solid border-stroke-neutral-default bg-neutral-default py-0 pr-unit-32 pl-inset-medium text-fg-neutral-default outline-none focus:border-stroke-brand-focus disabled:cursor-default disabled:bg-neutral-weak disabled:text-fg-neutral-subtle"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <img
        src={downIcon}
        alt=""
        className="pointer-events-none absolute top-1/2 right-inset-medium block -translate-y-1/2"
      />
    </span>
  );
}
