import { useEffect, useEffectEvent, useRef } from "react";

type ListEndTriggerProps = {
  /** 목록 끝이 화면에 가까워지면 부릅니다. */
  onReach: () => void;
};

// 무한 스크롤 목록의 끝에 두는 보이지 않는 표시입니다. 다음 쪽이 있을 때만 그립니다.
// 쪽을 이어 붙일 때마다 key를 바꿔 새로 그리면, 끝이 아직 화면 안에 있을 때 바로 다음 쪽을 부릅니다.
export function ListEndTrigger({ onReach }: ListEndTriggerProps) {
  const endRef = useRef<HTMLDivElement>(null);
  const reach = useEffectEvent(onReach);

  useEffect(() => {
    const end = endRef.current;
    if (!end) return;
    // PageLayout은 넓은 화면에서 main이 스크롤됩니다. 그때는 main을 기준으로 봅니다.
    const main = end.closest("main");
    const scrollsInMain =
      main !== null && getComputedStyle(main).overflowY !== "visible";
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) reach();
      },
      // 끝에 닿기 조금 전에 미리 부릅니다.
      { root: scrollsInMain ? main : null, rootMargin: "0px 0px 240px 0px" },
    );
    observer.observe(end);
    return () => observer.disconnect();
  }, []);

  return <div ref={endRef} aria-hidden="true" className="h-px" />;
}
