type PointPreviewBoxProps = {
  won: boolean;
  /** 예: "확인되면 +4P 받아요. 승리 +3, ..." */
  text: string;
};

// 결과 입력 화면의 승패와 받을 포인트 미리보기입니다.
export function PointPreviewBox({ won, text }: PointPreviewBoxProps) {
  return (
    <div
      aria-live="polite"
      className={`flex items-start gap-small rounded-md p-inset-medium ${
        won ? "bg-secondary-inverse" : "bg-neutral-weak"
      }`}
    >
      <span
        className={`typography-caption-r-bold shrink-0 rounded-sm bg-neutral-default px-inset-small py-inset-micro ${
          won ? "text-fg-accent-default" : "text-fg-neutral-secondary"
        }`}
      >
        {won ? "승리" : "패배"}
      </span>
      <p className="typography-label-r-regular m-0 break-keep text-fg-neutral-secondary">
        {text}
      </p>
    </div>
  );
}
