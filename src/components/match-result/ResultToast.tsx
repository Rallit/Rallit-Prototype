import alertIcon from "../../../assets/icons/toast-alert-round.svg";
import type { PageToastState } from "@/components/common/PageToast";
import { Toast } from "@/design-system/Toast";

type ResultToastProps = {
  /** 잠깐 보여 줄 알림 (예: "게임을 추가했어요"). 있으면 persistent 대신 보여 줍니다. */
  toast: PageToastState;
  onDismiss: () => void;
  /** 계속 떠 있는 안내 (예: "52시간 36분 후 확정돼요"). 없으면 null */
  persistent: string | null;
};

// 결과 기록 화면 아래의 토스트입니다. 자동 확정까지 남은 시간을 계속 보여 주고,
// 게임을 저장하는 등 잠깐 알릴 일이 있으면 그 자리에 3초 동안 바꿔 보여 줍니다.
export function ResultToast({
  toast,
  onDismiss,
  persistent,
}: ResultToastProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(16px+env(safe-area-inset-bottom,0px))] z-20 flex justify-center px-unit-16">
      {toast ? (
        <Toast
          key={toast.message}
          message={toast.message}
          icon={toast.error ? alertIcon : undefined}
          onDismiss={onDismiss}
        />
      ) : (
        <Toast key="persistent" message={persistent} />
      )}
    </div>
  );
}
