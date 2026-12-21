import { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import heroBackground from "../../assets/images/onboarding/hero-background.jpg";
import logoWhite from "../../assets/images/rallit-logo-white.svg";
import alertIcon from "../../assets/icons/toast-alert-round.svg";
import { startSocialLogin } from "@/apis/auth";
import type { SocialProvider } from "@/apis/auth.types";
import { LoginErrorDialog } from "@/components/auth/LoginErrorDialog";
import { SocialLoginButton } from "@/components/auth/SocialLoginButton";
import { Toast } from "@/design-system/Toast";
import { readLoginError, type LoginErrorKind } from "@/features/auth/callback";
import {
  LANDING_PATH,
  ONBOARDING_INTRO_PATH,
  SERVICE_HOME_PATH,
} from "@/features/auth/paths";
import { useAuthContext } from "@/hooks/useAuthContext";

// ONB-01-01 히어로 → 회원가입. 앱 첫 화면이자 로그인 화면입니다.
// 배경은 Figma의 배경 영상 자리(더미 사진)를 그대로 씁니다.
// 소셜 로그인에 실패하면 이 화면 위에 다이얼로그를 띄웁니다(ONB-01-03).
// 소셜 로그인 뒤 돌아온 주소(/auth/callback)에서 실패하면 /?login_error=<종류>로 돌아옵니다.
// 로그인한 사용자는 온보딩 여부에 따라 홈이나 서비스 소개로 보냅니다.
export default function LandingPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { authState, isLoggingOut, logoutError, completeLogin, retry } =
    useAuthContext();
  const [loadingProvider, setLoadingProvider] = useState<SocialProvider | null>(
    null,
  );
  const [startError, setStartError] = useState<LoginErrorKind | null>(null);
  const [restoreErrorClosed, setRestoreErrorClosed] = useState(false);
  const [closedLogoutError, setClosedLogoutError] = useState("");
  const callbackError = readLoginError(location.search);
  const restoreError =
    authState.status === "error" && !restoreErrorClosed ? "general" : null;
  const dialogKind = startError ?? callbackError ?? restoreError;
  const checking = authState.status === "checking";
  const isLoading = loadingProvider !== null || isLoggingOut;

  useEffect(() => {
    // 소셜 로그인 화면에서 뒤로 가기로 돌아오면 버튼을 다시 누를 수 있게 합니다.
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setLoadingProvider(null);
    };

    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  if (authState.status === "authenticated") {
    return (
      <Navigate
        to={
          authState.user.onboardingCompleted
            ? SERVICE_HOME_PATH
            : ONBOARDING_INTRO_PATH
        }
        replace
      />
    );
  }

  const handleLogin = async (provider: SocialProvider) => {
    if (isLoading) return;

    setLoadingProvider(provider);
    try {
      const user = await startSocialLogin(provider);
      // Supabase에 연결되어 있으면 소셜 로그인 화면으로 이동하므로 user가 없습니다.
      if (!user) return;
      completeLogin(user);
    } catch (error) {
      console.error(error);
      setStartError("general");
    }
    setLoadingProvider(null);
  };

  function closeDialog() {
    setStartError(null);
    if (restoreError) {
      // 로그인 상태를 읽지 못했으면 한 번 더 읽어 봅니다. 또 실패하면 다이얼로그 없이 첫 화면에 둡니다.
      setRestoreErrorClosed(true);
      retry();
    }
    if (callbackError) void navigate(LANDING_PATH, { replace: true });
  }

  return (
    <main className="relative mx-auto box-border flex min-h-dvh w-full max-w-[480px] flex-col overflow-hidden bg-common-black pt-[env(safe-area-inset-top,0px)] pr-[env(safe-area-inset-right,0px)] pb-[max(env(safe-area-inset-bottom,0px),52px)] pl-[env(safe-area-inset-left,0px)]">
      <img
        src={heroBackground}
        alt=""
        className="pointer-events-none absolute inset-0 size-full object-cover"
      />
      {/* Figma는 배경 사진을 어둡게 보정해 씁니다. 원본 사진에 오버레이 토큰을 덮어 비슷한 밝기로 맞춥니다. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-layer-overlay backdrop-blur-[2px]"
      />
      <p role="status" className="sr-only">
        {checking
          ? "로그인 상태를 확인하고 있어요"
          : loadingProvider
            ? "로그인 처리 중…"
            : isLoggingOut
              ? "로그아웃 처리 중…"
              : ""}
      </p>

      <div className="relative flex flex-col items-center pt-[81px]">
        <h1 className="m-0 flex">
          <img src={logoWhite} alt="Rallit" className="block" />
        </h1>
        <p className="typography-headline-bold m-0 mt-[36px] text-center text-fg-neutral-inverse">
          나에게 핏한 테니스 매치, 랠릿
        </p>
      </div>

      {/* 로그인 상태를 확인하는 동안에는 버튼을 숨겨, 로그인한 사용자가 버튼을 보지 않게 합니다. */}
      <div
        className={`relative mt-auto grid gap-small px-inset-large pt-inset-extra-large ${checking ? "invisible" : ""}`}
      >
        <SocialLoginButton
          provider="kakao"
          loading={loadingProvider === "kakao"}
          disabled={isLoading || checking}
          onClick={() => void handleLogin("kakao")}
        />
        <SocialLoginButton
          provider="google"
          loading={loadingProvider === "google"}
          disabled={isLoading || checking}
          onClick={() => void handleLogin("google")}
        />
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(168px+env(safe-area-inset-bottom,0px))] z-20 flex justify-center px-unit-16">
        <Toast
          message={
            logoutError && logoutError !== closedLogoutError
              ? logoutError
              : null
          }
          icon={alertIcon}
          onDismiss={() => setClosedLogoutError(logoutError)}
        />
      </div>

      <LoginErrorDialog kind={dialogKind} onConfirm={closeDialog} />
    </main>
  );
}
