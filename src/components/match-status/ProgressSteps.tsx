import stepDoneIcon from "../../../assets/icons/step-done.svg";
import stepTodoIcon from "../../../assets/icons/step-todo.svg";

type ProgressStepsProps = {
  /** 참가 신청한 시각 "8월 26일 14:36" */
  appliedLabel: string;
};

// 수락 대기(MCH-03-01)의 진행 단계: 참가 신청(끝남) 다음 호스트의 수락(기다리는 중).
export function ProgressSteps({ appliedLabel }: ProgressStepsProps) {
  return (
    <ol className="m-0 flex list-none flex-col gap-small p-0">
      <li className="flex items-center gap-small">
        {/* 점 아래 점선이 다음 단계까지 이어지도록 12px 칸 밖으로 그림이 넘칩니다. */}
        <span className="relative size-3 shrink-0">
          <img
            src={stepDoneIcon}
            alt=""
            className="absolute top-0 left-0 block"
          />
        </span>
        <span className="typography-label-r-medium min-w-0 flex-1 text-fg-neutral-default">
          참가 신청
        </span>
        <span className="typography-label-r-regular shrink-0 text-fg-neutral-tertiary">
          {appliedLabel}
        </span>
      </li>
      <li className="flex items-center gap-small">
        <span className="relative size-3 shrink-0">
          <img src={stepTodoIcon} alt="" className="block" />
        </span>
        <span className="typography-label-r-regular min-w-0 flex-1 text-fg-neutral-subtle">
          호스트의 수락
        </span>
      </li>
    </ol>
  );
}
