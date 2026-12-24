import { useEffect, useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router";

/** 넓은 창에서 화면마다 보던 위치. 방문 기록의 key로 찾습니다. */
const mainPositions = new Map<string, number>();

/**
 * 다른 화면으로 옮기면 맨 위부터 보여 주고, 뒤로 가기와 앞으로 가기(POP)는 보던 위치로 돌아갑니다.
 * 창이 480px 이하면 창이 스크롤되어 브라우저가 위치를 되돌립니다.
 * 더 넓으면 main이 스크롤되므로(PageLayout) 위치를 기억했다가 직접 되돌립니다.
 */
export function useScrollToTop() {
  const { key, pathname } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    function remember(event: Event) {
      if (event.target instanceof HTMLElement && event.target.matches("main")) {
        mainPositions.set(key, event.target.scrollTop);
      }
    }
    // 스크롤 이벤트는 위로 전달되지 않아 내려가는 단계에서 듣습니다.
    document.addEventListener("scroll", remember, true);
    return () => document.removeEventListener("scroll", remember, true);
  }, [key]);

  useLayoutEffect(() => {
    const returning = navigationType === "POP";
    if (!returning) window.scrollTo(0, 0);
    document
      .querySelector("main")
      ?.scrollTo(0, returning ? (mainPositions.get(key) ?? 0) : 0);
    // 같은 화면에서 주소의 상태나 쿼리만 바뀔 때는 움직이지 않도록 경로만 봅니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
}
