import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { readSocialToast, type SocialToast } from "@/features/player/paths";
import {
  ownBackTarget,
  type BackTarget,
  type ProposeReturnState,
} from "@/features/social/navigation";

// 매치 제안(PLY-02-02)을 열고, 제안을 보낸 뒤 다시 돌아오는 화면이 함께 쓰는 상태입니다.
// - 돌아오면 "<닉네임>님에게 경기를 제안했어요" 토스트(PLY-02-04)를 routeToast로 돌려줍니다.
// - 매치 제안 화면은 자기 기록을 이 화면으로 바꾸므로(replace), 뒤로 가기가 그만큼 더 돌아갑니다.
// - 앞에 앱 기록이 없으면 뒤로 가기는 fallbackPath로 갑니다.
export function useProposeReturn(fallbackPath: string) {
  const navigate = useNavigate();
  const location = useLocation();
  const [routeToast] = useState<SocialToast | null>(() =>
    readSocialToast(location.state),
  );
  const [back] = useState<BackTarget>(() =>
    ownBackTarget(location.state, location.key === "default"),
  );
  const hasRouteToast = readSocialToast(location.state) !== null;

  useEffect(() => {
    // 새로고침이나 뒤로 가기로 같은 토스트가 다시 뜨지 않게 토스트만 경로 상태에서 지웁니다.
    if (!hasRouteToast) return;
    void navigate(
      { pathname: location.pathname, search: location.search },
      { replace: true, state: { back } },
    );
  }, [hasRouteToast, navigate, back, location.pathname, location.search]);

  const goBack = useCallback(() => {
    if (back === "home") void navigate(fallbackPath, { replace: true });
    else void navigate(-back);
  }, [back, fallbackPath, navigate]);

  const proposeState: ProposeReturnState = {
    returnTo: `${location.pathname}${location.search}`,
    parentBack: back,
  };

  return { routeToast, goBack, proposeState };
}
