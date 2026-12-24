import { useEffect, useEffectEvent, useRef, useState } from "react";

const GUARD_KEY = "leaveGuard";

function pushGuard() {
  // 주소와 react-router의 상태(key, idx)를 그대로 복사하므로 화면은 바뀌지 않습니다.
  window.history.pushState({ ...window.history.state, [GUARD_KEY]: true }, "");
}

/**
 * 고친 내용이 있을 때 화면을 나가려 하면 한 번 묻습니다. 헤더와 브라우저의 뒤로 가기에 모두 씁니다.
 * BrowserRouter에서는 useBlocker를 쓸 수 없어서, 고친 순간 같은 주소의 기록을 하나 더 쌓아 둡니다.
 * 브라우저 뒤로 가기는 그 기록만 지우므로 화면에 남은 채로 물을 수 있습니다.
 *
 * - requestLeave: 헤더 뒤로 가기. 고친 것이 없으면 바로 나갑니다.
 * - leave: 묻지 않고 나갑니다(나가기 버튼, 저장한 뒤).
 * - stay: 계속 작성합니다.
 *
 * saving이면 저장이 끝날 때까지 나가지 않습니다. 나가도 저장은 되는데 "적용되지 않아요"라고 묻게 되고,
 * 저장이 끝난 뒤의 leave가 이미 떠난 화면에서 한 번 더 뒤로 가기 때문입니다.
 */
export function useLeaveGuard(
  dirty: boolean,
  saving: boolean,
  onLeave: () => void,
) {
  const [asking, setAsking] = useState(false);
  const guarded = useRef(false);
  const leaving = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    // 새로고침하면 쌓아 둔 기록 위에서 다시 시작합니다.
    if (window.history.state?.[GUARD_KEY]) guarded.current = true;
  }, []);

  useEffect(() => {
    if (!dirty || guarded.current) return;
    pushGuard();
    guarded.current = true;
  }, [dirty]);

  const handleBack = useEffectEvent(() => {
    if (!guarded.current) return;
    if ((dirty || saving) && !leaving.current) {
      pushGuard();
      if (!saving) setAsking(true);
      return;
    }
    guarded.current = false;
    leaving.current = false;
    onLeave();
  });

  useEffect(() => {
    const listener = () => handleBack();
    window.addEventListener("popstate", listener);
    return () => window.removeEventListener("popstate", listener);
  }, []);

  function leave() {
    if (!mounted.current) return;
    setAsking(false);
    if (!guarded.current) {
      onLeave();
      return;
    }
    // 쌓아 둔 기록을 지우면 handleBack이 이어서 나갑니다.
    leaving.current = true;
    window.history.back();
  }

  function requestLeave() {
    if (saving) return;
    if (dirty) setAsking(true);
    else leave();
  }

  return { asking, requestLeave, leave, stay: () => setAsking(false) };
}
