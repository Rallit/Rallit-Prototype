import { useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router";

/**
 * 다른 화면으로 옮기면 맨 위부터 보여 줍니다.
 * 뒤로 가기와 앞으로 가기(POP)는 브라우저가 보던 위치로 되돌리므로 그대로 둡니다.
 */
export function useScrollToTop() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useLayoutEffect(() => {
    if (navigationType !== "POP") window.scrollTo(0, 0);
    // 같은 화면에서 주소의 상태나 쿼리만 바뀔 때는 움직이지 않도록 경로만 봅니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
}
