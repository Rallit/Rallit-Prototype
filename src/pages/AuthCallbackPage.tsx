import { Navigate, useLocation } from "react-router";
import { PageLayout } from "@/design-system/PageLayout";
import { getCallbackError, loginErrorSearch } from "@/features/auth/callback";
import {
  LANDING_PATH,
  ONBOARDING_INTRO_PATH,
  SERVICE_HOME_PATH,
} from "@/features/auth/paths";
import { useAuthContext } from "@/hooks/useAuthContext";

// 소셜 로그인 뒤 돌아오는 주소(/auth/callback)입니다.
// Supabase가 주소의 로그인 정보를 읽어 세션을 만들면, 온보딩 여부에 따라 다음 화면으로 보냅니다.
// 실패하면 첫 화면으로 돌아가 실패 다이얼로그(ONB-01-03)를 띄웁니다.
export default function AuthCallbackPage() {
  const location = useLocation();
  const { authState } = useAuthContext();
  const callbackError = getCallbackError(location);

  if (callbackError === "canceled") {
    return <Navigate to={LANDING_PATH} replace />;
  }

  if (callbackError) {
    return (
      <Navigate to={LANDING_PATH + loginErrorSearch(callbackError)} replace />
    );
  }

  if (authState.status === "checking") {
    return (
      <PageLayout>
        <p role="status" className="sr-only">
          로그인을 완료하고 있어요
        </p>
      </PageLayout>
    );
  }

  if (authState.status !== "authenticated") {
    return <Navigate to={LANDING_PATH + loginErrorSearch("general")} replace />;
  }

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
