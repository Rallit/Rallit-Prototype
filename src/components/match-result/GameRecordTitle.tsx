import { useEffect, useId, useRef, useState } from "react";
import infoIcon from "../../../assets/icons/info.svg";
import { IconButton } from "@/design-system/IconButton";
import { Tooltip } from "@/design-system/Tooltip";

// '게임 기록' 제목과 설명 툴팁입니다. (i)를 누르면 열리고, 밖을 누르거나 Esc를 누르면 닫힙니다.
// Figma 툴팁의 둘째 줄 "모두 결과를 확정하면 즉시 확정 반영돼요"는 회의 결정(72시간 뒤 자동 확정)에 맞춰 바꿨습니다.
export function GameRecordTitle() {
  const [open, setOpen] = useState(false);
  const tooltipId = useId();
  const area = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function closeOnOutsidePointer(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !area.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsidePointer, true);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer, true);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div
      ref={area}
      className="relative flex items-center gap-micro pl-inset-micro"
    >
      <h2 className="typography-headline-bold m-0 text-fg-neutral-default">
        게임 기록
      </h2>
      <IconButton
        aria-label="게임 기록 설명"
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        icon={infoIcon}
        size="small"
        className="-m-3"
        onClick={() => setOpen((current) => !current)}
      />
      {open && (
        <div className="absolute bottom-full left-0 z-10 mb-small">
          <Tooltip id={tooltipId}>
            {
              "참가자 모두 게임을 추가하고 고칠 수 있어요.\n경기가 끝나고 72시간이 지나면 자동으로 확정돼요"
            }
          </Tooltip>
        </div>
      )}
    </div>
  );
}
