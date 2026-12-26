import { Suspense, lazy, useEffect } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";

import Footer from "./components/Footer";
import MobileBottomNav from "./components/MobileBottomNav";
import Navbar from "./components/Navbar";
import MaintenancePage from "./components/MaintenancePage";
import ProfileProblem from "./components/ProfileProblem";
import OfflineBanner from "./components/OfflineBanner";
import PlanBanner from "./components/PlanBanner";
import { AdminRoute, GuestRoute, ProtectedRoute } from "./components/ProtectedRoute";
import Admin from "./pages/admin/Admin";
import AiGradingAdmin from "./pages/admin/AiGradingAdmin";
import Billing from "./pages/Billing";
import Dashboard from "./pages/Dashboard";
import ForgotPassword from "./pages/ForgotPassword";
import GuestPractice from "./pages/GuestPractice";
import Home from "./pages/Home";
import { ExperimentEnzymeRoute } from "./pages/ExperimentEnzyme";
import Experiments from "./pages/Experiments";
import { ExperimentFoodTestsRoute } from "./pages/ExperimentFoodTests";
import { ExperimentRespirationRoute } from "./pages/ExperimentRespiration";
import { ExperimentTranspirationRoute } from "./pages/ExperimentTranspiration";
import { ExperimentOsmosisRoute } from "./pages/ExperimentOsmosis";
import { ExperimentPhotosynthesisRoute } from "./pages/ExperimentPhotosynthesis";
import Login from "./pages/Login";
import ParentPublicReport from "./pages/ParentPublicReport";
import Plan from "./pages/Plan";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import WelcomeChallenge from "./pages/WelcomeChallenge";
import ParentReport from "./pages/ParentReport";
import PracticeSession from "./pages/PracticeSession";
import PracticeSetup from "./pages/PracticeSetup";
import Profile from "./pages/Profile";
import Revision from "./pages/Revision";
import Signup from "./pages/Signup";
import { useAuth } from "./lib/auth";
import { useSiteFlags } from "./lib/maintenance";
import { captureRefFromUrl } from "./lib/referral";
import { pageWidth } from "./lib/layout";
import { cx } from "./lib/utils";

// Capture-only route for the landing-page stills. `import.meta.env.MODE` is "capture" only for
// `vite build --mode capture`, so a production build folds this to false and drops the import.
const CaptureRoute = import.meta.env.MODE === "capture" ? lazy(() => import("./pages/__capture/CapturePage")) : null;

// Anything that is not a route. Most people who land here followed a link someone shared, and a shared
// report link stops working after 30 days (or the moment the student turns sharing off), so say that.
function NotFound() {
  return (
    <div className="rounded-xl border border-border bg-card p-10 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">This page does not exist</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        If someone sent you a link to a student report, those links stop working after 30 days, and the
        student can turn sharing off before that. Ask them to send a new one.
      </p>
      <p className="mt-2 text-sm text-muted-foreground" dir="rtl">
        لو حد بعتلك لينك تقرير، اللينكات دي بتقف بعد 30 يوم، والطالب ممكن يقفل المشاركة قبل كده. اطلب منه يبعتلك واحد جديد.
      </p>
      <Link
        to="/"
        className="mt-5 inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
      >
        Go to the home page
      </Link>
    </div>
  );
}

export default function App() {
  const { pathname, search } = useLocation();
  const { user, profile, profileLoading, profileState, isAdmin } = useAuth();
  const { maintenance } = useSiteFlags();

  useEffect(() => {
    captureRefFromUrl(search);
  }, [search]);

  if (CaptureRoute && pathname.startsWith("/__capture/")) {
    return (
      <Suspense fallback={null}>
        <CaptureRoute name={pathname.slice("/__capture/".length)} />
      </Suspense>
    );
  }

  if (pathname.startsWith("/p/")) {
    return (
      <Routes>
        <Route path="/p/:token" element={<ParentPublicReport />} />
      </Routes>
    );
  }

  // Signed in, but no profile behind the session: say it on every page. Without this the pages that
  // need a board (practice, dashboard, plan) wait for a profile that is never coming and the student
  // stares at a skeleton or a white screen with no message, no retry and no way to tell anyone.
  if (user && (profileState === "missing" || profileState === "error")) {
    return <ProfileProblem state={profileState} />;
  }

  // Maintenance mode: everyone except admins sees the maintenance page. Logged-out visitors can still open the
  // login pages, so the admin can sign in (a student who signs in is shown the maintenance page right after).
  if (maintenance && !isAdmin) {
    const loginPage = pathname === "/login" || pathname === "/forgot-password";
    if (user && (profileLoading || !profile)) return <div className="min-h-screen bg-white" />; // wait: could be the admin
    if (user || !loginPage) return <MaintenancePage showAdminLink={!user} />;
  }

  return (
    <div className="flex min-h-screen w-full max-w-full flex-col overflow-x-hidden">
      <Navbar />
      <OfflineBanner />
      <PlanBanner />
      <main
        className={cx(
          pageWidth(pathname),
          "flex-1 overflow-x-hidden pt-8 print:max-w-none print:p-0",
          user ? "pb-[calc(var(--bottom-nav-h)+1.5rem+env(safe-area-inset-bottom))] md:pb-10" : "pb-10"
        )}
      >
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/try" element={<GuestPractice />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />

          <Route element={<GuestRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route path="/welcome-challenge" element={<WelcomeChallenge />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/experiments" element={<Experiments />} />
            <Route path="/experiments/enzyme-temperature" element={<ExperimentEnzymeRoute />} />
            <Route path="/experiments/photosynthesis" element={<ExperimentPhotosynthesisRoute />} />
            <Route path="/experiments/osmosis" element={<ExperimentOsmosisRoute />} />
            <Route path="/experiments/food-tests" element={<ExperimentFoodTestsRoute />} />
            <Route path="/experiments/transpiration" element={<ExperimentTranspirationRoute />} />
            <Route path="/experiments/respiration" element={<ExperimentRespirationRoute />} />
            <Route path="/practice" element={<PracticeSetup />} />
            <Route path="/practice/session" element={<PracticeSession />} />
            <Route path="/revision" element={<Revision />} />
            <Route path="/plan" element={<Plan />} />
            <Route path="/bookmarks" element={<Navigate to="/revision?tab=bookmarks" replace />} />
            <Route path="/history" element={<Navigate to="/revision?tab=history" replace />} />
            <Route path="/report" element={<ParentReport />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/settings" element={<Navigate to="/profile" replace />} />
            <Route path="/settings/billing" element={<Billing />} />

            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<Admin />} />
              <Route path="/admin/ai-grading" element={<AiGradingAdmin />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {(pathname === "/" || pathname === "/privacy" || pathname === "/terms") && <Footer />}
      <MobileBottomNav />
    </div>
  );
}
