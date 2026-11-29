import { NumberStepper } from "@/design-system/NumberStepper";
import { MAX_GAMES, type SetScore } from "@/features/match/result";

type SetScoreStepperProps = {
  /** 왼쪽 칸 이름. 예: "나", "태윤" */
  leftLabel: string;
  rightLabel: string;
  value: SetScore;
  onChange: (value: SetScore) => void;
  /** 화면 읽기 프로그램에 읽어 줄 세트 이름. 예: "1세트" */
  setLabel: string;
};

// 한 세트의 게임 수를 양쪽에 - / + 로 입력합니다(결과 입력, 이의 제기의 실제 스코어).
export function SetScoreStepper({
  leftLabel,
  rightLabel,
  value,
  onChange,
  setLabel,
}: SetScoreStepperProps) {
  return (
    <div
      role="group"
      aria-label={setLabel}
      className="grid grid-cols-2 gap-small"
    >
      <NumberStepper
        label={leftLabel}
        value={value.left}
        max={MAX_GAMES}
        onChange={(left) => onChange({ ...value, left })}
      />
      <NumberStepper
        label={rightLabel}
        value={value.right}
        max={MAX_GAMES}
        onChange={(right) => onChange({ ...value, right })}
      />
    </div>
  );
}
