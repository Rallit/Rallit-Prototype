import { BottomSheet } from "@/design-system/BottomSheet";

type MessagePhraseSheetProps = {
  open: boolean;
  phrases: readonly string[];
  onSelect: (phrase: string) => void;
  onClose: () => void;
};

// 매치 제안의 [자주 쓰는 문구]를 누르면 여는 시트입니다. 문구를 고르면 한 줄 메시지에 넣고 닫습니다.
export function MessagePhraseSheet({
  open,
  phrases,
  onSelect,
  onClose,
}: MessagePhraseSheetProps) {
  return (
    <BottomSheet
      id="message-phrases"
      title="자주 쓰는 문구"
      open={open}
      onDismiss={onClose}
    >
      {(dismiss) => (
        <ul className="m-0 flex list-none flex-col p-0 pb-inset-large">
          {phrases.map((phrase) => (
            <li key={phrase}>
              <button
                type="button"
                onClick={() => dismiss(() => onSelect(phrase))}
                className="typography-body-regular box-border flex min-h-[52px] w-full cursor-pointer appearance-none items-center border-0 bg-transparent px-inset-large py-inset-medium text-left text-fg-neutral-default active:bg-neutral-weak"
              >
                {phrase}
              </button>
            </li>
          ))}
        </ul>
      )}
    </BottomSheet>
  );
}
