import type { PropsWithChildren } from "react";

// 빨간 배지입니다. 취소된 매치(MCH-02-08, MCH-04-05), 남은 시간 "3분 남음"(종료 매치), "노쇼 -3P"(MCH-05-04), "D+1"(MY-01-06)에 씁니다.
// 디자인 시스템 Badge에 경고 색이 없어 같은 크기로 따로 만들었습니다.
// Figma의 bg/system/alert(#feebea)는 코드 토큰에서 bg-system-error와 같은 값이라 그것을 씁니다.
export function AlertBadge({ children }: PropsWithChildren) {
  return (
    <span className="typography-caption-r-bold box-border inline-flex h-unit-24 w-fit shrink-0 items-center justify-center rounded-sm bg-system-error px-inset-small py-inset-micro whitespace-nowrap text-fg-accent-assistive">
      {children}
    </span>
  );
}
