import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { OnboardingProvider } from "../features/onboarding";
import { UserStatsProvider } from "../features/user-stats/UserStatsProvider";
import { AppLayout } from "../layouts/AppLayout";
import { AuthPage } from "../pages/AuthPage";
import { VerifyEmailPage } from "../pages/VerifyEmailPage";
import { DashboardPage } from "../pages/DashboardPage";
import { PlacementTestPage } from "../pages/PlacementTestPage";

const BuddySelectionPage = lazy(() => import("../pages/BuddySelectionPage").then((module) => ({ default: module.BuddySelectionPage })));
const Buddy3DPage = lazy(() => import("../pages/Buddy3DPage").then((module) => ({ default: module.Buddy3DPage })));
const BuddyRoomPage = lazy(() => import("../pages/BuddyRoomPage").then((module) => ({ default: module.BuddyRoomPage })));
const MissionsPage = lazy(() => import("../pages/MissionsPage").then((module) => ({ default: module.MissionsPage })));
const ProfilePage = lazy(() => import("../pages/ProfilePage").then((module) => ({ default: module.ProfilePage })));
const ProgressPage = lazy(() => import("../pages/ProgressPage").then((module) => ({ default: module.ProgressPage })));
const QuizPage = lazy(() => import("../pages/QuizPage").then((module) => ({ default: module.QuizPage })));
const QuizResultPage = lazy(() => import("../pages/QuizResultPage").then((module) => ({ default: module.QuizResultPage })));
const RewardsPage = lazy(() => import("../pages/RewardsPage").then((module) => ({ default: module.RewardsPage })));

function RouteFallback() {
  const { t } = useTranslation();

  return (
    <div className="grid min-h-screen place-items-center bg-[#f7f8fc] px-4">
      <div className="app-card p-6 text-center">
        <p className="text-sm font-black uppercase tracking-[0.16em] text-slate-500">{t("common.appName")}</p>
        <p className="mt-2 text-xl font-black">{t("routeFallback.loading3d")}</p>
      </div>
    </div>
  );
}

function ProtectedApp() {
  const { mode, isLoading } = useAuth();
  const location = useLocation();
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f7f8fc] px-4">
        <div className="app-card p-6 text-center">
          <p className="text-sm font-black uppercase tracking-[0.16em] text-slate-500">{t("common.appName")}</p>
          <p className="mt-2 text-xl font-black">{t("authState.checkingSession")}</p>
        </div>
      </div>
    );
  }

  if (mode === "signed_out") {
    return <Navigate replace state={{ from: `${location.pathname}${location.search}${location.hash}` }} to="/auth" />;
  }

  return (
    <UserStatsProvider>
      <OnboardingProvider>
        <AppLayout />
      </OnboardingProvider>
    </UserStatsProvider>
  );
}

export function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/placement-test" element={<PlacementTestPage />} />
        <Route path="/" element={<ProtectedApp />}>
          <Route index element={<Navigate replace to="dashboard" />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="buddies" element={<BuddySelectionPage />} />
          <Route path="buddy-room" element={<BuddyRoomPage />} />
          <Route path="quiz" element={<QuizPage />} />
          <Route path="quiz-result" element={<QuizResultPage />} />
          <Route path="missions" element={<MissionsPage />} />
          <Route path="progress" element={<ProgressPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="achievements" element={<RewardsPage />} />
          <Route path="buddy-3d" element={<Buddy3DPage />} />
          <Route path="*" element={<Navigate replace to="dashboard" />} />
        </Route>
        <Route path="*" element={<Navigate replace to="/dashboard" />} />
      </Routes>
    </Suspense>
  );
}
