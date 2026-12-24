import { ActionButton } from "@/design-system/ActionButton";

type MatchListErrorProps = {
  onRetry: () => void;
};

// 매치 목록 조회 실패(Figma 4442:39883)입니다. 추가로 불러오지 못했을 때도 목록 아래에 같은 것을 둡니다.
export function MatchListError({ onRetry }: MatchListErrorProps) {
  return (
    <div
      role="alert"
      className="box-border flex h-[180px] flex-col items-center justify-center gap-medium py-inset-extra-large"
    >
      <p className="typography-body-regular m-0 w-[280px] text-center text-fg-neutral-tertiary">
        매치를 불러오지 못했어요.
      </p>
      <ActionButton size="S" onClick={onRetry}>
        다시 시도하기
      </ActionButton>
    </div>
  );
}
