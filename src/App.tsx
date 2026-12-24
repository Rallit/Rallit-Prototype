import { Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import { AuthProvider } from "@/contexts/AuthProvider";
import { LANDING_PATH } from "@/features/auth/paths";
import { useScrollToTop } from "@/hooks/useScrollToTop";
import { routes } from "@/routes";

export default function App() {
  useScrollToTop();

  return (
    <AuthProvider>
      <Suspense>
        <Routes>
          {routes.map((route) => (
            <Route key={route.path} path={route.path} element={route.element} />
          ))}
          <Route path="*" element={<Navigate to={LANDING_PATH} replace />} />
        </Routes>
      </Suspense>
    </AuthProvider>
  );
}
