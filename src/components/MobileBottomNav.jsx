import { useEffect, useRef } from "react";
import { BookOpenCheck, CalendarCheck, CalendarClock, LayoutDashboard } from "lucide-react";
import { NavLink } from "react-router-dom";

import { useAuth } from "../lib/auth";
import { cx } from "../lib/utils";

const TABS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/practice", label: "Practice", icon: BookOpenCheck },
  { to: "/revision", label: "Revision", icon: CalendarCheck },
  { to: "/plan", label: "Plan", icon: CalendarClock },
];

export default function MobileBottomNav() {
  const { user } = useAuth();
  const navRef = useRef(null);

  // Its real height, including the phone's home indicator, so the page can reserve exactly that much
  // and the last option of a question stops above it instead of running underneath it.
  useEffect(() => {
    const el = navRef.current;
    if (!el) return;
    const publish = () =>
      document.documentElement.style.setProperty("--bottom-nav-h", `${Math.round(el.getBoundingClientRect().height)}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(el);
    return () => observer.disconnect();
  }, [user]);

  if (!user) return null;

  return (
    <nav
      ref={navRef}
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
