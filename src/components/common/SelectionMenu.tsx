import {
  useEffect,
  useEffectEvent,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";

export type SelectionMenuOption<Value extends string> = {
  value: Value;
  label: string;
  /** 글자 앞에 붙일 20px 그림(은행 로고, 프로필 등) */
  leading?: ReactNode;
};

type SelectionMenuProps<Value extends string> = {
  /** 스크린 리더용 이름. 예: "정렬" */
  label: string;
  options: SelectionMenuOption<Value>[];
  /** 지금 고른 값. 아직 고르지 않았으면 null */
  value: Value | null;
  onSelect: (value: Value) => void;
  /** 메뉴 밖을 누르거나 Esc, Tab을 누르면 부릅니다. 메뉴를 닫고 연 버튼에 초점을 돌려줍니다. */
  onClose: () => void;
  /** 위치와 너비. 예: "top-full left-0 w-40" */
  className?: string;
};

// Figma SelectionMenu(3463:34584). 하나만 고르는 떠 있는 목록입니다. 고른 항목은 파란 글자입니다.
// 메뉴를 연 버튼과 같은 부모(relative) 안에 둡니다. 그래야 버튼을 다시 눌러 닫을 수 있습니다.
export function SelectionMenu<Value extends string>({
  label,
  options,
  value,
  onSelect,
  onClose,
  className = "top-full left-0 w-40",
}: SelectionMenuProps<Value>) {
  const menuRef = useRef<HTMLDivElement>(null);
  const close = useEffectEvent(onClose);

  useEffect(() => {
    const menu = menuRef.current;
    const selected =
      menu?.querySelector<HTMLButtonElement>('[aria-checked="true"]') ??
      menu?.querySelector<HTMLButtonElement>('[role="menuitemradio"]');
    selected?.focus({ preventScroll: true });

    function closeOnOutside(event: PointerEvent) {
      const area = menuRef.current?.parentElement;
      if (event.target instanceof Node && !area?.contains(event.target)) {
        close();
      }
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      // 시트나 모달 안에서 열었을 때 메뉴만 닫습니다.
      event.preventDefault();
      event.stopPropagation();
      close();
    }
    document.addEventListener("pointerdown", closeOnOutside, true);
    document.addEventListener("keydown", closeOnEscape, true);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside, true);
      document.removeEventListener("keydown", closeOnEscape, true);
    };
  }, []);

  function moveFocus(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "Tab") {
      onClose();
      return;
    }
    const items = [
      ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
        '[role="menuitemradio"]',
      ),
    ];
    const index = items.findIndex((item) => item === document.activeElement);
    const next = {
      ArrowDown: index + 1,
      ArrowUp: index - 1,
      Home: 0,
      End: items.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    items[(next + items.length) % items.length]?.focus();
  }

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={label}
      onKeyDown={moveFocus}
      className={`absolute z-20 box-border flex max-h-[264px] flex-col overflow-y-auto rounded-md bg-neutral-default p-inset-micro shadow-toast ${className}`}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="menuitemradio"
            aria-checked={selected}
            tabIndex={-1}
            onClick={() => onSelect(option.value)}
            className="box-border flex h-10 w-full shrink-0 cursor-pointer appearance-none items-center gap-small rounded-sm border-0 bg-transparent px-inset-medium text-left"
          >
            {option.leading}
            <span
              className={`min-w-0 flex-1 truncate ${
                selected
                  ? "typography-label-r-medium text-fg-accent-default"
                  : "typography-label-r-regular text-fg-neutral-secondary"
              }`}
            >
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
