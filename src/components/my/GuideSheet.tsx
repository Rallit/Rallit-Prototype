import type { ReactNode } from "react";
import { BottomCTA } from "@/design-system/BottomCTA";
import { BottomSheet } from "@/design-system/BottomSheet";

type GuideSheetProps = {
  id: string;
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
};

// 설정(MY-01-04)의 내 계정·알림 설정·문의하기·이용안내를 띄우는 시트입니다.
// Figma에 하위 화면이 없어 새 경로를 만들지 않고 설정 화면 위에 시트로 엽니다.
export function GuideSheet({
  id,
  title,
  open,
  onClose,
  children,
}: GuideSheetProps) {
  return (
    <BottomSheet
      id={id}
      title={title}
      open={open}
      onDismiss={onClose}
      className="max-h-[85dvh] overflow-y-auto"
    >
      {(dismiss) => (
        <>
          <div className="flex flex-col gap-large px-inset-large pt-inset-small pb-inset-large">
            {children}
          </div>
          <div className="sticky bottom-0 bg-neutral-default pt-inset-medium">
            <BottomCTA
              primaryAction={{ children: "확인", onClick: () => dismiss() }}
            />
          </div>
        </>
      )}
    </BottomSheet>
  );
}

type GuideItemProps = {
  title: string;
  children: ReactNode;
};

/** 시트 안의 소제목과 설명 한 묶음 */
export function GuideItem({ title, children }: GuideItemProps) {
  return (
    <div className="flex flex-col gap-micro">
      <h3 className="typography-body-bold m-0 text-fg-neutral-default">
        {title}
      </h3>
      <p className="typography-label-r-regular m-0 break-keep text-fg-neutral-secondary">
        {children}
      </p>
    </div>
  );
}
