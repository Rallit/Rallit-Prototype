import type { ResultTask } from "@/apis/matchResults.types";
import { InfoLine } from "@/components/common/InfoLine";
import { ActionButton } from "@/design-system/ActionButton";
import { Badge } from "@/design-system/Badge";
import {
  formatDday,
  formatDeadline,
  formatMatchDateTime,
  matchTypeLabels,
} from "@/features/player/format";
import { resultTaskCopy } from "@/features/match/status";

type ResultTaskCardProps = {
  task: ResultTask;
  onAction: () => void;
};

// 매치 현황 맨 위의 결과 카드: 결과 기록 필요, 결과 확인 요청, 결과 수정 요청.
export function ResultTaskCard({ task, onAction }: ResultTaskCardProps) {
  const copy = resultTaskCopy[task.task];
  const opponents = task.opponentNicknames.join("·");

  return (
    <article className="flex flex-col gap-medium rounded-lg border border-solid border-stroke-brand-focus bg-neutral-default p-inset-large">
      <div className="flex items-center justify-between gap-small">
        <h2 className="typography-label-l-bold m-0 text-fg-neutral-default">
          {copy.title}
        </h2>
        <span className="flex shrink-0 items-center gap-micro">
          <Badge variant="blue">{formatDday(task.deadline)}</Badge>
          <span className="typography-caption-r-regular text-fg-neutral-tertiary">
            {formatDeadline(task.deadline)}까지 {copy.deadline}
          </span>
        </span>
      </div>
      <div className="flex flex-col gap-unit-4">
        <p className="typography-label-r-bold m-0 truncate text-fg-neutral-default">
          {/* 편은 게임을 기록할 때 정해지므로, 상대만 따로 고르지 않고 함께한 사람을 모두 적습니다. */}
          {opponents
            ? `${opponents}님과의 경기`
            : matchTypeLabels[task.matchType]}
        </p>
        <InfoLine
          items={[
            formatMatchDateTime(task.startsAt),
            task.courtName,
            matchTypeLabels[task.matchType],
          ]}
        />
      </div>
      <ActionButton fullWidth onClick={onAction}>
        {copy.action}
      </ActionButton>
    </article>
  );
}
