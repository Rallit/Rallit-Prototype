import { Toast } from "@/design-system/Toast";

type CtaToastProps = {
  message: string | null;
  icon?: string;
  /** 없으면 저절로 닫히지 않습니다(신청 불가 안내처럼 계속 보일 때). */
  onDismiss?: () => void;
};

// 매치 상세 아래 버튼 바로 위에 띄우는 토스트입니다(Figma HOME-02-05·06 위치).
export function CtaToast({ message, icon, onDismiss }: CtaToastProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(97px+env(safe-area-inset-bottom,0px))] z-20 flex justify-center px-unit-16">
      <Toast
        message={message}
        icon={icon}
        onDismiss={onDismiss}
        className="max-w-full min-w-0"
      />
    </div>
  );
}
