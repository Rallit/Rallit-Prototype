import { useLayoutEffect, useRef, type PropsWithChildren } from "react";

// 화면 전체를 아래에서 위로 시트처럼 올리며 엽니다(매치 제안 PLY-02-02 메모 "밑에서 위로 시트처럼 올라오게, 대신 full").
// 움직임 줄이기를 켠 기기에서는 바로 보여 줍니다.
export function SlideUpPage({ children }: PropsWithChildren) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animation = element.animate(
      [{ transform: "translateY(100%)" }, { transform: "translateY(0)" }],
      { duration: 240, easing: "ease-out" },
    );
    return () => animation.cancel();
  }, []);

  return <div ref={ref}>{children}</div>;
}
