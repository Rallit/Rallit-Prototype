import { Badge } from "@/design-system/Badge";
import { formatDeadline } from "@/features/player/format";
import { remainingLabel } from "@/features/match/result";

type ResultDeadlineProps = {
  deadline: string;
  /** 예: "확인해 주세요", "응답해 주세요" */
  action: string;
};

// 남은 시간 배지와 기한: "47시간 남음 11.22(금) 19:00까지 확인해 주세요"
export function ResultDeadline({ deadline, action }: ResultDeadlineProps) {
  const remaining = remainingLabel(deadline);
  return (
    <div className="flex items-center gap-small">
      <Badge variant={remaining === "기한 지남" ? "neutral" : "blue"}>
        {remaining}
      </Badge>
      <span className="typography-label-r-medium min-w-0 truncate text-fg-neutral-secondary">
        {formatDeadline(deadline)}까지 {action}
      </span>
    </div>
  );
}
