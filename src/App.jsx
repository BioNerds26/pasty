import { Route, Routes, useLocation } from "react-router-dom";

import Footer from "./components/Footer";
import MobileBottomNav, { hidesBottomNav } from "./components/MobileBottomNav";
import Navbar from "./components/Navbar";
import PlanBanner from "./components/PlanBanner";
import { AdminRoute, GuestRoute, ProtectedRoute } from "./components/ProtectedRoute";
import Admin from "./pages/admin/Admin";
import Billing from "./pages/Billing";
import Bookmarks from "./pages/Bookmarks";
import Dashboard from "./pages/Dashboard";
import History from "./pages/History";
import Home from "./pages/Home";
import Login from "./pages/Login";
import ParentReport from "./pages/ParentReport";
import PracticeSession from "./pages/PracticeSession";
import PracticeSetup from "./pages/PracticeSetup";
import Revision from "./pages/Revision";
import Signup from "./pages/Signup";
import { useAuth } from "./lib/auth";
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
  const { pathname } = useLocation();
  const { user } = useAuth();
  return (
    <div className="flex min-h-screen w-full max-w-full flex-col overflow-x-clip">
      <Navbar />
      <PlanBanner />
      <main
        className={cx(
          "mx-auto w-full max-w-7xl min-w-0 flex-1 overflow-x-clip px-4 pt-8 sm:px-6 lg:px-8 print:max-w-none print:p-0",
          // room for the bottom bar, except where the bar is hidden (practice session)
          user && !hidesBottomNav(pathname) ? "pb-20 md:pb-8" : "pb-8"
        )}
      >
        <Routes>
          <Route path="/" element={<Home />} />

          {/* Only for logged-out visitors */}
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
          </Route>

          {/* Only for logged-in users; others are sent to /login */}
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/practice" element={<PracticeSetup />} />
            <Route path="/practice/session" element={<PracticeSession />} />
            <Route path="/revision" element={<Revision />} />
            <Route path="/bookmarks" element={<Bookmarks />} />
            <Route path="/history" element={<History />} />
            <Route path="/report" element={<ParentReport />} />
            <Route path="/settings" element={<Placeholder title="Profile" />} />
            <Route path="/settings/billing" element={<Billing />} />

            {/* Admins only; everyone else is sent to /dashboard */}
            <Route element={<AdminRoute />}>
              <Route path="/admin" element={<Admin />} />
            </Route>
          </Route>

          <Route path="*" element={<Placeholder title="Page not found" />} />
        </Routes>
      </main>
      {pathname === "/" && <Footer />}
      <MobileBottomNav />
    </div>
  );
}
