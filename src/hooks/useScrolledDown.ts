import { useEffect, useState } from "react";

/**
 * 화면을 맨 위에서 조금이라도 내렸는지.
 * PageLayout은 좁은 화면(480px 이하)에서는 창이, 넓은 화면에서는 main이 스크롤되어 둘 다 봅니다.
 */
export function useScrolledDown() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function update() {
      const main = document.querySelector("main");
      setScrolled(window.scrollY > 0 || (main?.scrollTop ?? 0) > 0);
    }
    // main의 스크롤 이벤트는 document까지 올라오지 않아 capture로 듣습니다.
    const options = { capture: true, passive: true };
    document.addEventListener("scroll", update, options);
    return () => document.removeEventListener("scroll", update, options);
  }, []);

  return scrolled;
}
