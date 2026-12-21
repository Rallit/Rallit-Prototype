import warningIcon from "../../../assets/icons/warning.svg";

type ErrorCaptionProps = {
  id?: string;
  message: string;
};

/** 빨간 경고 아이콘과 오류 문구 */
export function ErrorCaption({ id, message }: ErrorCaptionProps) {
  return (
    <p
      id={id}
      role="alert"
      className="typography-caption-r-regular m-0 flex items-start gap-micro text-fg-system-error"
    >
      <img src={warningIcon} alt="" className="mt-px block shrink-0" />
      <span className="min-w-0 flex-1 break-keep">{message}</span>
    </p>
  );
}
