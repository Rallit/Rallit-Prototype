import type { PlayerRankingRow } from "@/apis/rankings.types";
import { ActionButton } from "@/design-system/ActionButton";

type PeriodStartCardProps = {
  /** "주" 또는 "달" */
  unit: string;
  onFind: () => void;
};

// 이번 기간에 내 경기가 없을 때 내 순위 카드 자리에 보여 줍니다(랭킹 · 주 시작).
export function PeriodStartCard({ unit, onFind }: PeriodStartCardProps) {
  return (
    <section
      aria-label="내 순위"
      className="flex flex-col gap-large rounded-lg bg-neutral-default p-inset-large"
    >
      <div className="flex flex-col gap-micro">
        <span className="typography-caption-r-medium text-fg-neutral-tertiary">
          이번 {unit} 내 순위
        </span>
        <p className="typography-heading-bold m-0 break-keep whitespace-pre-line text-fg-neutral-default">
          {`이번 ${unit} 첫 경기를 치고\n순위에 올라보세요`}
        </p>
      </div>
      <ActionButton size="M" fullWidth onClick={onFind}>
        랭킹 매치 상대 찾기
      </ActionButton>
    </section>
  );
}

type PreviousResultCardProps = {
  unit: string;
  rows: PlayerRankingRow[];
};

// 지난 기간 결과: 1위와 내 순위.
export function PreviousResultCard({ unit, rows }: PreviousResultCardProps) {
  const first = rows.find((row) => row.pointsRank === 1);
  const me = rows.find((row) => row.isMe);
  if (!first) return null;

  return (
    <section
      aria-label={`지난${unit} 결과`}
      className="flex flex-col gap-medium rounded-lg bg-neutral-default p-inset-large"
    >
      <h2 className="typography-label-l-bold m-0 text-fg-neutral-default">
        지난{unit} 결과
      </h2>
      <dl className="m-0 flex flex-col gap-small">
        <div className="flex items-center justify-between">
          <dt className="typography-label-r-medium text-fg-neutral-secondary">
            1위 {first.isMe ? "나" : first.nickname}
          </dt>
          <dd className="typography-label-r-bold m-0 text-fg-neutral-default">
            {first.points}P
          </dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="typography-label-r-medium text-fg-accent-default">
            {me ? `내 순위 ${me.pointsRank}위` : "내 순위 없음"}
          </dt>
          <dd className="typography-label-r-bold m-0 text-fg-accent-default">
            {me ? `${me.points}P` : "-"}
          </dd>
        </div>
      </dl>
    </section>
  );
}
