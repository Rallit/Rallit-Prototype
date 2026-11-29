import { InfoLine } from "@/components/common/InfoLine";

type ResultSummaryCardProps = {
  /** 예: "태윤님이 입력한 결과" */
  caption: string;
  /** 예: "태윤 6 : 4 지우 (나)" */
  score: string;
  meta: string[];
};

// 이의 제기 화면 위쪽의 입력된 결과 요약입니다.
export function ResultSummaryCard({
  caption,
  score,
  meta,
}: ResultSummaryCardProps) {
  return (
    <section className="flex flex-col gap-micro rounded-lg bg-neutral-weak p-inset-large">
      <span className="typography-caption-r-medium text-fg-neutral-tertiary">
        {caption}
      </span>
      <p className="typography-headline-bold m-0 break-keep text-fg-neutral-default">
        {score}
      </p>
      <InfoLine tone="tertiary" items={meta} />
    </section>
  );
}
