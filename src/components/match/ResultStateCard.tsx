import { ActionButton } from "@/design-system/ActionButton";

type ResultStateCardProps = {
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
};

// 결과 화면에서 지금 할 수 있는 일이 없을 때의 안내입니다.
// 예: 이미 결과를 보냈어요, 입력 기한이 지났어요, 운영진이 확인하고 있어요
export function ResultStateCard({
  title,
  description,
  action,
}: ResultStateCardProps) {
  return (
    <section
      role="status"
      className="flex flex-col items-center gap-medium rounded-lg bg-neutral-weak px-inset-large py-inset-extra-large text-center"
    >
      <div className="flex flex-col gap-micro">
        <h2 className="typography-headline-bold m-0 break-keep text-fg-neutral-default">
          {title}
        </h2>
        {description && (
          <p className="typography-label-r-regular m-0 break-keep text-fg-neutral-secondary">
            {description}
          </p>
        )}
      </div>
      {action && (
        <ActionButton size="M" onClick={action.onClick}>
          {action.label}
        </ActionButton>
      )}
    </section>
  );
}
