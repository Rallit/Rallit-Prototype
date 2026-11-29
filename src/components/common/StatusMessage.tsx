import { TextButton } from "@/design-system/TextButton";

type StatusMessageProps =
  | { kind: "loading"; message?: string }
  | { kind: "error"; message: string; onRetry?: () => void };

// 불러오는 중, 불러오지 못함 문구입니다.
export function StatusMessage(props: StatusMessageProps) {
  if (props.kind === "loading") {
    return (
      <p
        role="status"
        className="typography-body-regular m-0 py-inset-extra-large text-center text-fg-neutral-tertiary"
      >
        {props.message ?? "불러오는 중이에요"}
      </p>
    );
  }

  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-micro rounded-md bg-system-error p-inset-large text-center"
    >
      <p className="typography-body-regular m-0 break-keep text-fg-system-error">
        {props.message}
      </p>
      {props.onRetry && (
        <TextButton label="다시 시도" onClick={props.onRetry} />
      )}
    </div>
  );
}
