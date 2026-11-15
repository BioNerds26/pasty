import { ArrowRight } from "lucide-react";
import { Link, Route, Routes } from "react-router-dom";

import Navbar from "./components/Navbar";
import PlanBanner from "./components/PlanBanner";
import { AdminRoute, GuestRoute, ProtectedRoute } from "./components/ProtectedRoute";
import Admin from "./pages/admin/Admin";
import Billing from "./pages/Billing";
import Bookmarks from "./pages/Bookmarks";
import Dashboard from "./pages/Dashboard";
import History from "./pages/History";
import Login from "./pages/Login";
import ParentReport from "./pages/ParentReport";
import PracticeSession from "./pages/PracticeSession";
import PracticeSetup from "./pages/PracticeSetup";
import Revision from "./pages/Revision";
import Signup from "./pages/Signup";

function Home() {
  return (
    <section className="flex flex-col items-center py-24 text-center">
      <span className="mb-4 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
        Cambridge 0610 · Edexcel 4BI1
      </span>
      <h1 className="max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
        Master IGCSE Biology, one question at a time.
      </h1>
      <p className="mt-4 max-w-xl text-muted-foreground">
        Classified questions, past papers, video explanations, and a revision
        plan built around your weak spots.
      </p>
      <Link
        to="/practice"
        className="mt-8 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
      >
        Start practicing <ArrowRight className="size-4" />
      </Link>
    </section>
  );
}

function Placeholder({ title }) {
  return (
    <div className="rounded-xl border border-border bg-card p-10 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">Coming in a later phase.</p>
    </div>
  );
}

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <PlanBanner />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8 print:max-w-none print:p-0">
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
    </div>
  );
}
