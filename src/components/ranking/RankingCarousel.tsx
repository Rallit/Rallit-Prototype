import { useState, type ReactNode, type UIEvent } from "react";
import { CarouselIndicator } from "@/design-system/CarouselIndicator";
import { useHorizontalMouseDrag } from "@/hooks/useHorizontalMouseDrag";

type RankingCarouselProps = {
  label: string;
  /** 한 장씩 넘기는 카드들 */
  slides: { key: string; content: ReactNode }[];
};

// 랭킹 화면 위쪽의 넘기는 카드(PLY-05-01): 이번 주 TOP 3, 내 순위.
// 카드는 화면 양옆 28px 안쪽에 붙고, 다음 카드가 오른쪽에 조금 보입니다.
export function RankingCarousel({ label, slides }: RankingCarouselProps) {
  const [page, setPage] = useState(1);
  const drag = useHorizontalMouseDrag();

  function updatePage(event: UIEvent<HTMLDivElement>) {
    const list = event.currentTarget;
    const first = list.firstElementChild as HTMLElement | null;
    if (!first) return;
    const step =
      first.offsetWidth + parseFloat(getComputedStyle(list).columnGap);
    const next = Math.round(list.scrollLeft / step) + 1;
    setPage(Math.min(Math.max(next, 1), slides.length));
  }

  return (
    <section aria-label={label} className="flex flex-col gap-micro">
      {/* 위아래 여백은 카드 그림자가 잘리지 않게 두고, 바깥 여백으로 되돌립니다. */}
      <div
        {...drag}
        onScroll={updatePage}
        className="relative -mx-unit-16 -my-unit-24 flex snap-x snap-mandatory scroll-px-7 gap-unit-16 overflow-x-auto px-7 py-unit-24 [scrollbar-width:none]"
      >
        {slides.map((slide, index) => (
          <div
            key={slide.key}
            role="group"
            aria-roledescription="슬라이드"
            aria-label={`${slides.length}장 중 ${index + 1}번째`}
            className="w-full shrink-0 snap-start"
          >
            {slide.content}
          </div>
        ))}
      </div>
      <CarouselIndicator
        currentPage={page}
        totalPages={slides.length}
        className="self-center"
      />
    </section>
  );
}
