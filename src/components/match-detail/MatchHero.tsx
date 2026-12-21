import { useEffect, useRef, useState } from "react";
import courtPlaceholder from "../../../assets/images/court-placeholder.png";
import { Header } from "@/design-system/Header";

type MatchHeroProps = {
  onBack: () => void;
};

// 매치 상세 맨 위: 코트 사진(자리표시)과 그 위에 겹친 헤더입니다.
// 사진 위에서는 헤더가 투명하고 글자가 흰색입니다. 240px쯤 내리면 흰 배경·검은 글자로 바꾸고 사진 위 그림자를 끕니다.
export function MatchHero({ onBack }: MatchHeroProps) {
  const marker = useRef<HTMLDivElement>(null);
  const [solid, setSolid] = useState(false);

  useEffect(() => {
    const target = marker.current;
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) =>
      setSolid(!entry.isIntersecting),
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div
        className={`sticky top-0 z-10 -mx-unit-16 -mb-14 transition-colors ${solid ? "bg-neutral-default" : ""}`}
      >
        <Header
          variant="subpage"
          title="매치 상세"
          tone={solid ? "strong" : "inverse"}
          onBack={onBack}
        />
      </div>
      <div className="relative -mx-unit-16 h-[280px] overflow-hidden bg-neutral-weak">
        <img
          src={courtPlaceholder}
          alt=""
          className="block size-full object-cover"
        />
        <div
          ref={marker}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[240px]"
        />
        {!solid && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[140px] bg-linear-to-b from-layer-overlay to-transparent"
          />
        )}
      </div>
    </>
  );
}
