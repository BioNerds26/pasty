import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import Footer from "./components/Footer";
import MobileBottomNav from "./components/MobileBottomNav";
import Navbar from "./components/Navbar";
import OfflineBanner from "./components/OfflineBanner";
import PlanBanner from "./components/PlanBanner";
import { AdminRoute, GuestRoute, ProtectedRoute } from "./components/ProtectedRoute";
import Admin from "./pages/admin/Admin";
import AiGradingAdmin from "./pages/admin/AiGradingAdmin";
import Billing from "./pages/Billing";
import Bookmarks from "./pages/Bookmarks";
import Dashboard from "./pages/Dashboard";
import ForgotPassword from "./pages/ForgotPassword";
import GuestPractice from "./pages/GuestPractice";
import History from "./pages/History";
import Home from "./pages/Home";
import Login from "./pages/Login";
import ParentPublicReport from "./pages/ParentPublicReport";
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
import { captureRefFromUrl } from "./lib/referral";
import { pageWidth } from "./lib/layout";
import { cx } from "./lib/utils";

function Placeholder({ title }) {
  return (
    <div className="rounded-xl border border-border bg-card p-10 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">Coming in a later phase.</p>
    </div>
  );
}

export default function App() {
  const { pathname, search } = useLocation();
  const { user } = useAuth();

  // Keep an invite code from any address (?ref=...) until the visitor signs up
  useEffect(() => {
    captureRefFromUrl(search);
  }, [search]);

  // The public parent report is its own page: no navbar, no bottom bar, no login prompts
  if (pathname.startsWith("/p/")) {
    return (
      <Routes>
        <Route path="/p/:token" element={<ParentPublicReport />} />
      </Routes>
    );
  }

  return (
    <div className="flex min-h-screen w-full max-w-full flex-col overflow-x-clip">
      <Navbar />
      <OfflineBanner />
      <PlanBanner />
      <main
        className={cx(
          pageWidth(pathname),
          "flex-1 overflow-x-clip pt-8 print:max-w-none print:p-0",
          // room under the content so the fixed bottom bar never covers a button
          user ? "pb-24 md:pb-10" : "pb-10"
        )}
      >
        <Routes>
          <Route path="/" element={<Home />} />

          {/* Free practice for visitors without an account (a logged-in user is sent to /practice) */}
          <Route path="/try" element={<GuestPractice />} />

          {/* Legal pages: public */}
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />

          {/* Password reset by emailed code: public, and deliberately NOT inside GuestRoute or ProtectedRoute.
              Checking the code signs the student in, and they must stay here on step 3 until the new password is saved. */}
          <Route path="/forgot-password" element={<ForgotPassword />} />

          {/* Only for logged-out visitors */}
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
          </Route>

          {/* Only for logged-in users; others are sent to /login */}
          <Route element={<ProtectedRoute />}>
            <Route path="/welcome-challenge" element={<WelcomeChallenge />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/practice" element={<PracticeSetup />} />
            <Route path="/practice/session" element={<PracticeSession />} />
            <Route path="/revision" element={<Revision />} />
            <Route path="/bookmarks" element={<Bookmarks />} />
            <Route path="/history" element={<History />} />
            <Route path="/report" element={<ParentReport />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/settings" element={<Navigate to="/profile" replace />} />
            <Route path="/settings/billing" element={<Billing />} />

            {/* Admins only; everyone else is sent to /dashboard */}
            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<Admin />} />
              <Route path="/admin/ai-grading" element={<AiGradingAdmin />} />
            </Route>
          </Route>

          <Route path="*" element={<Placeholder title="Page not found" />} />
        </Routes>
      </main>
      {(pathname === "/" || pathname === "/privacy" || pathname === "/terms") && <Footer />}
      <MobileBottomNav />
    </div>
  );
}
