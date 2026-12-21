import type { ReactNode } from "react";

type FormFieldProps = {
  label: string;
  labelId?: string;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
};

/** 매치 열기 입력 칸 하나: 위에 이름표, 아래에 입력 칸 */
export function FormField({
  label,
  labelId,
  htmlFor,
  className,
  children,
}: FormFieldProps) {
  return (
    <div
      className={["flex min-w-0 flex-col gap-medium", className]
        .filter(Boolean)
        .join(" ")}
    >
      <label
        id={labelId}
        htmlFor={htmlFor}
        className="typography-label-r-medium text-fg-neutral-secondary"
      >
        {label}
      </label>
      {children}
    </div>
  );
}
