import { Link } from "react-router";
import alertIcon from "../../../assets/icons/toast-alert-round.svg";
import { Toast } from "@/design-system/Toast";

export type PageToastState = {
  message: string;
  /** 오류 토스트는 느낌표 아이콘을 씁니다. */
  error?: boolean;
  /** 있으면 토스트를 눌러 이 경로로 갑니다. */
  to?: string;
} | null;

type PageToastProps = {
  toast: PageToastState;
  onDismiss: () => void;
  /** 화면 아래에서 띄울 높이. 하단 탭이나 아래 버튼이 있으면 그 위로 올립니다. */
  bottom?: "tab" | "cta" | "page";
};

// 화면 아래쪽에 띄우는 토스트입니다. 디자인 시스템의 Toast를 감싸고, 누르면 이동하는 토스트를 더했습니다.
export function PageToast({
  toast,
  onDismiss,
  bottom = "tab",
}: PageToastProps) {
  const position =
    bottom === "tab"
      ? "bottom-[96px]"
      : bottom === "cta"
        ? "bottom-[88px]"
        : "bottom-[calc(16px+env(safe-area-inset-bottom,0px))]";
  const content = (
    <Toast
      message={toast?.message ?? null}
      icon={toast?.error ? alertIcon : undefined}
      onDismiss={onDismiss}
      durationMs={toast?.to ? 4000 : 3000}
      className="max-w-full min-w-0"
    />
  );

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 z-20 flex justify-center px-unit-16 ${position}`}
    >
      {toast?.to ? (
        <Link
          to={toast.to}
          className="pointer-events-auto max-w-full min-w-0 no-underline"
          aria-label={`${toast.message}. 눌러서 이동`}
        >
          {content}
        </Link>
      ) : (
        content
      )}
    </div>
  );
}
