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
