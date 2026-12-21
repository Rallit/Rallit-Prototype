import {
  CANCEL_POLICY_LINES,
  CANCEL_POLICY_TITLE,
} from "@/features/match-detail/policy";

// 매치 상세 맨 아래의 취소 규정입니다(Figma의 "취소, 환불 규정" 자리).
export function CancelPolicy() {
  return (
    <section
      aria-labelledby="match-policy-title"
      className="flex flex-col gap-medium"
    >
      <h3
        id="match-policy-title"
        className="typography-headline-bold m-0 text-fg-neutral-default"
      >
        {CANCEL_POLICY_TITLE}
      </h3>
      <ul className="typography-body-regular m-0 list-none break-keep p-0 text-fg-neutral-secondary">
        {CANCEL_POLICY_LINES.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  );
}
