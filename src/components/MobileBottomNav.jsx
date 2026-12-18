import { useEffect, useRef, useState } from "react";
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
  const [viewport, setViewport] = useState(null);

  // The bar is pinned to the visual viewport, not the layout one. A student who pinches in keeps a
  // 390px layout viewport but sees about 240px of it, and a bar sized to the layout viewport then
  // runs off the right edge with the last tab unreachable. This keeps all four tabs on the glass at
  // any zoom level, and costs nothing when the page is not zoomed.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const sync = () => {
      // A page that is wider than the phone (or zoomed out to fit one) makes the visual viewport wider
      // than the screen's own column. The bar must never be wider than that column, or its last tab
      // sits off the edge and the student has to scroll sideways to reach it.
      const column = document.documentElement.clientWidth || vv.width;
      const width = Math.min(Math.round(vv.width), column);
      setViewport({
        width,
        left: Math.min(Math.round(vv.offsetLeft), Math.max(0, column - width)),
        bottom: Math.round(window.innerHeight - vv.height - vv.offsetTop),
      });
    };
    sync();
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    window.addEventListener("resize", sync);
    return () => {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, [user]);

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
      style={viewport ? { width: `${viewport.width}px`, left: `${viewport.left}px`, right: "auto", bottom: `${viewport.bottom}px` } : undefined}
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 box-border max-w-full overflow-hidden border-t border-border/60 bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden print:hidden"
    >
      <div className="grid h-16 grid-cols-4">
        {TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cx(
                "tap flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors active:bg-muted/60",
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
