import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import downIcon from "../../../assets/icons/down.svg";
import {
  rankingSortOptions,
  type RankingSort,
} from "@/features/ranking/period";

type RankingSortMenuProps = {
  sort: RankingSort;
  onSortChange: (sort: RankingSort) => void;
};

// 순위표 기준 드롭다운(PLY-05-01 버튼, PLY-05-02 3156:22886 펼친 목록): 포인트순, 참여순.
export function RankingSortMenu({ sort, onSortChange }: RankingSortMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const current = rankingSortOptions.find((option) => option.value === sort);

  useEffect(() => {
    if (!open) return;
    // 펼치면 지금 고른 기준에 초점을 둡니다. 위아래 화살표로 옮깁니다.
    menuRef.current
      ?.querySelector<HTMLButtonElement>('[aria-checked="true"]')
      ?.focus();
    function closeOnOutside(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  function moveFocus(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "Tab") {
      setOpen(false);
      return;
    }
    const items = [
      ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
        '[role="menuitemradio"]',
      ),
    ];
    const index = items.findIndex((item) => item === document.activeElement);
    let next: number;
    switch (event.key) {
      case "ArrowDown":
        next = index + 1;
        break;
      case "ArrowUp":
        next = index - 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = items.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    items[(next + items.length) % items.length]?.focus();
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`순위표 기준: ${current?.label ?? ""}`}
        onClick={() => setOpen((value) => !value)}
        className="typography-label-r-medium box-border flex cursor-pointer appearance-none items-center gap-micro rounded-[10px] border border-solid border-stroke-neutral-default bg-neutral-default py-inset-small pr-inset-small pl-inset-medium text-fg-neutral-secondary"
      >
        {current?.label}
        <img src={downIcon} alt="" className="block size-5" />
      </button>
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label="순위표 기준"
          onKeyDown={moveFocus}
          className="absolute top-full right-0 z-10 mt-micro box-border w-[220px] rounded-md border border-solid border-stroke-neutral-weak bg-neutral-default py-inset-small shadow-fab"
        >
          {rankingSortOptions.map((option) => {
            const selected = option.value === sort;
            return (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                tabIndex={-1}
                onClick={() => {
                  onSortChange(option.value);
                  setOpen(false);
                  buttonRef.current?.focus();
                }}
                className="flex w-full cursor-pointer appearance-none items-center justify-between border-0 bg-transparent px-inset-large py-2.5 text-start"
              >
                <span className="flex flex-col gap-0.5">
                  <span
                    className={
                      selected
                        ? "typography-label-r-bold text-fg-accent-default"
                        : "typography-label-r-medium text-fg-neutral-default"
                    }
                  >
                    {option.label}
                  </span>
                  <span className="typography-caption-r-medium text-fg-neutral-tertiary">
                    {option.description}
                  </span>
                </span>
                {selected && (
                  <span
                    aria-hidden="true"
                    className="typography-label-r-bold text-fg-accent-default"
                  >
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
