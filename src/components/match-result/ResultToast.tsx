import { Toast } from "@/design-system/Toast";

// 결과 기록 화면 아래에 계속 떠 있는 안내입니다. 예: "52시간 36분 후 확정돼요"
// Figma 설명(3463:28741)대로 사라지지 않습니다. 없으면 null을 넘깁니다.
export function ResultToast({ message }: { message: string | null }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(16px+env(safe-area-inset-bottom,0px))] z-20 flex justify-center px-unit-16">
      <Toast message={message} />
    </div>
  );
}
