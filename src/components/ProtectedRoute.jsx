import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth";

function FullPageMessage({ children }) {
  return (
    <div className="py-24 text-center text-sm text-muted-foreground">{children}</div>
  );
}

// Wrap pages that need a logged-in user. Not logged in -> /login.
export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageMessage>Loading…</FullPageMessage>;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

// Wrap /admin. Only profiles with is_admin = true get in; everyone else goes to /dashboard.
// (This only hides the page. The real protection is the database rules.)
export function AdminRoute() {
  const { profile, profileLoading, isAdmin } = useAuth();

  if (profileLoading) return <FullPageMessage>Loading…</FullPageMessage>;
  if (!profile || !isAdmin) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

// Wrap /login and /signup. Already logged in -> go to the app.
export function GuestRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageMessage>Loading…</FullPageMessage>;
  if (user) {
    const target = location.state?.from?.pathname || "/dashboard";
    return <Navigate to={target} replace />;
  }
  return <Outlet />;
}
