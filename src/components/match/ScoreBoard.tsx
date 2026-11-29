import { InfoLine } from "@/components/common/InfoLine";
import { Badge } from "@/design-system/Badge";
import { Profile } from "@/design-system/Profile";
import { headlineScore, setSummary } from "@/features/match/result";

type ScoreSide = {
  /** 예: "태윤", "지우 (나)", 복식은 "태윤·서아" */
  name: string;
  games: number[];
  won: boolean;
};

type ScoreBoardProps = {
  left: ScoreSide;
  right: ScoreSide;
  /** 세트 요약 뒤에 붙일 정보. 예: ["단식", "랭킹 매치"] */
  meta: string[];
  isRetired?: boolean;
};

function Side({ side }: { side: ScoreSide }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-small">
      <Profile size="S" />
      <span className="typography-label-l-bold max-w-full truncate text-fg-neutral-default">
        {side.name}
      </span>
      {side.won ? (
        <Badge variant="blue">승</Badge>
      ) : (
        <Badge variant="neutral">패</Badge>
      )}
    </div>
  );
}

// 결과 확인·결과 수정 요청 받음의 스코어판: 양쪽 이름과 승·패, 큰 스코어, 세트 요약.
export function ScoreBoard({ left, right, meta, isRetired }: ScoreBoardProps) {
  const [leftScore, rightScore] = headlineScore(left.games, right.games);

  return (
    <section
      aria-label={`${left.name} ${leftScore} 대 ${right.name} ${rightScore}`}
      className="flex flex-col items-center gap-large rounded-lg bg-neutral-weak px-inset-large py-inset-extra-large"
    >
      <div className="flex w-full items-start gap-small">
        <Side side={left} />
        <p
          aria-hidden="true"
          className="typography-title-bold m-0 flex shrink-0 items-center gap-medium self-center"
        >
          <span
            className={
              left.won ? "text-fg-neutral-default" : "text-fg-neutral-tertiary"
            }
          >
            {leftScore}
          </span>
          <span className="text-fg-neutral-subtle">:</span>
          <span
            className={
              right.won ? "text-fg-neutral-default" : "text-fg-neutral-tertiary"
            }
          >
            {rightScore}
          </span>
        </p>
        <Side side={right} />
      </div>
      <InfoLine
        tone="tertiary"
        items={[
          setSummary(left.games, right.games),
          ...(isRetired ? ["기권·중단"] : []),
          ...meta,
        ]}
      />
    </section>
  );
}
