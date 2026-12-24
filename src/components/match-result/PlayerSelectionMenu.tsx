import { useEffect, useEffectEvent, useRef } from "react";
import type { GamePlayer } from "@/apis/matchResults.types";
import { PlayerAvatar } from "./PlayerAvatar";

type PlayerSelectionMenuProps = {
  /** 스크린 리더용 이름. 예: "WIN 플레이어" */
  label: string;
  players: GamePlayer[];
  selectedIds: string[];
  /** 정원이 차는 등 지금 고를 수 없는 플레이어 */
  disabledIds: string[];
  onToggle: (userId: string) => void;
  onClose: () => void;
};

// 게임 입력 시트에서 플레이어를 고르는 메뉴입니다. 여러 명을 고를 수 있습니다.
// 메뉴 밖을 누르거나 Esc를 누르면 닫힙니다. 메뉴를 연 버튼은 같은 부모 안에 둡니다.
export function PlayerSelectionMenu({
  label,
  players,
  selectedIds,
  disabledIds,
  onToggle,
  onClose,
}: PlayerSelectionMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const close = useEffectEvent(onClose);

  useEffect(() => {
    function closeOnOutsidePointer(event: PointerEvent) {
      const area = menuRef.current?.parentElement;
      if (event.target instanceof Node && !area?.contains(event.target)) {
        close();
      }
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      // 시트 전체가 닫히지 않게 메뉴만 닫습니다.
      event.preventDefault();
      event.stopPropagation();
      close();
    }
    document.addEventListener("pointerdown", closeOnOutsidePointer, true);
    document.addEventListener("keydown", closeOnEscape, true);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer, true);
      document.removeEventListener("keydown", closeOnEscape, true);
    };
  }, []);

  return (
    <div
      ref={menuRef}
      role="group"
      aria-label={label}
      className="absolute right-[calc(100%+8px)] bottom-[-20px] z-10 box-border flex max-h-[264px] w-[160px] flex-col overflow-y-auto rounded-md bg-neutral-default p-inset-micro shadow-toast"
    >
      {players.map((player) => {
        const selected = selectedIds.includes(player.userId);
        const disabled = disabledIds.includes(player.userId);
        return (
          <button
            key={player.userId}
            type="button"
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => onToggle(player.userId)}
            className="box-border flex h-10 w-full shrink-0 cursor-pointer appearance-none items-center gap-small rounded-sm border-0 bg-transparent px-inset-medium text-left disabled:cursor-default"
          >
            <PlayerAvatar
              nickname={player.nickname}
              size="S"
              highlighted={selected}
            />
            <span
              className={`min-w-0 truncate ${
                selected
                  ? "typography-label-r-medium text-fg-accent-default"
                  : disabled
                    ? "typography-label-r-regular text-fg-neutral-subtle"
                    : "typography-label-r-regular text-fg-neutral-secondary"
              }`}
            >
              {player.nickname}
            </span>
          </button>
        );
      })}
    </div>
  );
}
