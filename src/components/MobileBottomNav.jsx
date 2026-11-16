import { Bookmark, BookOpenCheck, CalendarCheck, LayoutDashboard } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";

import { useAuth } from "../lib/auth";
import { cx } from "../lib/utils";

const TABS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/practice", label: "Practice", icon: BookOpenCheck },
  { to: "/revision", label: "Revision", icon: CalendarCheck },
  { to: "/bookmarks", label: "Bookmarks", icon: Bookmark },
];

// Pages where the bar would get in the way: the landing page, a running practice session
// (it has its own Previous / Next buttons, and the diagrams need the full screen) and the printable parent report.
export const hidesBottomNav = (pathname) =>
  pathname === "/" || pathname.startsWith("/practice/session") || pathname.startsWith("/report");

// App-style tab bar for phones. Hidden from tablets up, where the top navigation is used.
export default function MobileBottomNav() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (!user || hidesBottomNav(pathname)) return null;

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden print:hidden"
    >
      <div className="grid h-16 grid-cols-4">
        {TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cx(
                "flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors active:bg-muted/60",
                isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon className="size-6" strokeWidth={isActive ? 2.4 : 1.8} />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
