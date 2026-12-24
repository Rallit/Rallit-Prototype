import closeIcon from "../../../assets/icons/close.svg";
import { ActionButton } from "@/design-system/ActionButton";
import { Divider } from "@/design-system/Divider";
import { IconButton } from "@/design-system/IconButton";

export type SnackBarState = {
  message: string;
  /** 있으면 [취소] 같은 되돌리기 버튼을 보여 줍니다. */
  actionLabel?: string;
  onAction?: () => void;
} | null;

type SnackBarProps = {
  snackBar: SnackBarState;
  onClose: () => void;
  /** 화면 아래에서 띄울 높이. 하단 탭이나 아래 버튼이 있으면 그 위로 올립니다. */
  bottom?: "tab" | "cta" | "page";
};

// Figma SnackBar(1799:11245, PLY-03-02 3195:33779, MCH-02-02 3272:34464)입니다.
// 저절로 닫히지 않고, [취소]나 X를 눌러야 닫힙니다. 문구가 길면 두 줄까지 보여 줍니다.
export function SnackBar({ snackBar, onClose, bottom = "tab" }: SnackBarProps) {
  const position =
    bottom === "tab"
      ? "bottom-[96px]"
      : bottom === "cta"
        ? "bottom-[88px]"
        : "bottom-[calc(24px+env(safe-area-inset-bottom,0px))]";

  return (
    <div
      role="status"
      className={`pointer-events-none fixed inset-x-0 z-20 flex justify-center px-unit-16 ${position}`}
    >
      {snackBar && (
        <div className="pointer-events-auto box-border flex min-h-12 max-w-[343px] min-w-0 items-center gap-medium rounded-lg bg-neutral-default px-inset-large shadow-toast">
          <span className="typography-body-medium my-unit-12 line-clamp-2 min-w-0 flex-1 text-fg-neutral-default">
            {snackBar.message}
          </span>
          {snackBar.actionLabel && snackBar.onAction && (
            <ActionButton
              variant="tertiary"
              size="S"
              className="shrink-0"
              onClick={snackBar.onAction}
            >
              {snackBar.actionLabel}
            </ActionButton>
          )}
          <Divider
            orientation="vertical"
            className="h-auto! min-h-12 self-stretch"
          />
          <IconButton
            aria-label="닫기"
            icon={closeIcon}
            iconClassName="size-6"
            className="-mx-2.5"
            onClick={onClose}
          />
        </div>
      )}
    </div>
  );
}
