import type { PropsWithChildren } from "react";

type GuideNoteProps = PropsWithChildren<{
  /** 오류처럼 꼭 봐야 하는 안내면 "error" */
  tone?: "default" | "error";
}>;

// 화면 아래쪽의 회색 안내 문구 상자입니다. 예: "OO님에게 확인 요청이 가요..."
export function GuideNote({ children, tone = "default" }: GuideNoteProps) {
  return (
    <p
      role={tone === "error" ? "alert" : undefined}
      className={`typography-caption-r-regular m-0 rounded-md p-inset-medium break-keep ${
        tone === "error"
          ? "bg-system-error text-fg-system-error"
          : "bg-neutral-weak text-fg-neutral-secondary"
      }`}
    >
      {children}
    </p>
  );
}
