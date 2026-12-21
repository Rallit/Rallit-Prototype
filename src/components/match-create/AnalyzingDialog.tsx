import { useEffect, useId, useRef } from "react";

// 예약 캡처를 분석하는 동안 띄우는 팝업(HOME-03-03)입니다. 분석이 끝날 때까지 닫을 수 없습니다.

/** 점 네 개 위치(가운데 기준 x). 첫 점(연두)이 나머지를 넘어 오른쪽 끝으로 뛰고, 나머지는 한 칸씩 왼쪽으로 옵니다. */
const DOT_LEFT = ["left-[11px]", "left-[25px]", "left-[39px]", "left-[53px]"];

function LoadingDots() {
  const dots = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timing: KeyframeAnimationOptions = {
      duration: 600,
      iterations: Number.POSITIVE_INFINITY,
    };
    const [lead, ...rest] = dots.current;
    const animations: Animation[] = [];
    if (lead) {
      animations.push(
        lead.animate(
          [
            { transform: "translate(0px, 0px)", opacity: 0, offset: 0 },
            {
              transform: "translate(5.25px, -8.04px)",
              opacity: 1,
              offset: 0.125,
            },
            { transform: "translate(21px, -21px)", opacity: 1, offset: 0.5 },
            {
              transform: "translate(31.5px, -14.85px)",
              opacity: 1,
              offset: 0.75,
            },
            { transform: "translate(42px, 0px)", opacity: 0, offset: 1 },
          ],
          { ...timing, easing: "linear" },
        ),
      );
    }
    for (const dot of rest) {
      if (!dot) continue;
      animations.push(
        dot.animate(
          [
            { transform: "translateX(0px)" },
            { transform: "translateX(-14px)" },
          ],
          { ...timing, easing: "cubic-bezier(0.215, 0.61, 0.355, 1)" },
        ),
      );
    }
    return () => animations.forEach((animation) => animation.cancel());
  }, []);

  return (
    <div aria-hidden="true" className="relative h-12 w-[72px] shrink-0">
      {DOT_LEFT.map((left, index) => (
        <span
          key={left}
          ref={(element) => {
            dots.current[index] = element;
          }}
          className={`absolute top-[22px] size-2 rounded-pill ${left} ${index === 0 ? "bg-primary-strong" : "bg-layer-overlay"}`}
        />
      ))}
    </div>
  );
}

type AnalyzingDialogProps = {
  open: boolean;
};

export function AnalyzingDialog({ open }: AnalyzingDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      className="fixed inset-0 m-0 box-border h-dvh max-h-none w-full max-w-none place-items-center overflow-hidden border-0 bg-transparent p-0 open:grid backdrop:bg-transparent"
    >
      <div aria-hidden="true" className="absolute inset-0 bg-layer-overlay" />
      <div
        role="status"
        className="relative box-border flex h-[140px] w-[240px] flex-col items-center justify-center gap-micro rounded-lg bg-neutral-default p-inset-extra-large"
      >
        <p
          id={titleId}
          className="typography-headline-bold m-0 text-fg-neutral-secondary"
        >
          분석중...
        </p>
        {open && <LoadingDots />}
      </div>
    </dialog>
  );
}
