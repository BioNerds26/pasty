import { useEffect, useRef } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { BookOpenCheck, CalendarCheck, CalendarClock, LayoutDashboard, LogIn, ShieldCheck, Sparkles, User } from "lucide-react";

import { useAuth } from "../lib/auth";
import { pageWidth } from "../lib/layout";
import { usePilot } from "../lib/maintenance";
import { useUpgrade } from "../lib/upgrade";
import { cx } from "../lib/utils";
import BrandLogo from "./BrandLogo";
import NotificationBell from "./NotificationBell";
import ThemeToggle from "./ThemeToggle";

const NAV_LINKS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/practice", label: "Practice", icon: BookOpenCheck },
  { to: "/revision", label: "Revision", icon: CalendarCheck },
  { to: "/plan", label: "Plan", icon: CalendarClock },
];
const PROFILE_LINK = { to: "/profile", label: "Profile", icon: User };
const ADMIN_LINK = { to: "/admin", label: "Admin", icon: ShieldCheck };

function getInitials(name) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function AvatarLink({ user, profile }) {
  const { pathname } = useLocation();
  const name = profile?.full_name || user.user_metadata?.full_name || "Student";
  const avatarUrl = user.user_metadata?.avatar_url;
  const active = pathname === "/profile";

  return (
    <Link
      to="/profile"
      aria-label="Your profile and settings"
      title="Profile & settings"
      className={cx(
        "flex size-9 items-center justify-center overflow-hidden rounded-full border bg-accent text-xs font-semibold text-accent-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        active ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/60"
      )}
    >
      {avatarUrl ? <img src={avatarUrl} alt={name} className="size-full object-cover" /> : getInitials(name)}
    </Link>
  );
}

export default function Navbar() {
  const { user, profile, loading, isPro, isExpired, isAdmin } = useAuth();
  const { openUpgrade } = useUpgrade();
  const pilot = usePilot();
  const { pathname } = useLocation();
  const headerRef = useRef(null);

  // The header's real height, not the 64px it looks like. In an installed app on a phone with a notch
  // the status bar adds to it, and the old hard-coded top-16 left whatever stuck under it hidden.
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const publish = () =>
      document.documentElement.style.setProperty("--header-h", `${Math.round(el.getBoundingClientRect().height)}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(el);
    window.addEventListener("orientationchange", publish);
    return () => {
      observer.disconnect();
      window.removeEventListener("orientationchange", publish);
    };
  }, []);

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-50 w-full border-b border-border/60 bg-background pt-[env(safe-area-inset-top)] print:hidden"
    >
      <div className={cx(pageWidth(pathname), "relative grid h-16 grid-cols-2 items-center md:grid-cols-[1fr_auto_1fr]")}>
        {/* Left: the wordmark. No mascot in the header: she was asked off it on every page. */}
        <div className="flex items-center justify-self-start">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandLogo />
            <span className="text-lg font-semibold tracking-tight">Pasty</span>
          </Link>
        </div>

        {/* Center: primary links (desktop) */}
        <nav className="hidden items-center gap-1 rounded-full border border-border/60 bg-card/60 p-1 md:flex">
          {[...NAV_LINKS, ...(user ? [PROFILE_LINK] : []), ...(isAdmin ? [ADMIN_LINK] : [])].map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cx(
                  "flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )
              }
            >
              <Icon className="size-4" />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Right: theme, notifications, upgrade, avatar */}
        <div className="flex items-center gap-1.5 justify-self-end">
          <ThemeToggle />
          {!loading && user && <NotificationBell />}

          {!loading && user && profile && !isPro && (
            <button
              type="button"
              onClick={() => openUpgrade()}
              className="hidden h-9 items-center gap-1.5 rounded-full border border-border/60 bg-transparent px-3.5 text-sm font-medium transition hover:bg-muted md:inline-flex"
            >
              <Sparkles className="size-4 text-primary" />
              {pilot ? "Get access" : isExpired ? "Renew Pro" : "Upgrade to Pro"}
            </button>
          )}

          {!loading &&
            (user ? (
              <AvatarLink user={user} profile={profile} />
            ) : (
              <Link
                to="/login"
                className="inline-flex h-9 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90"
              >
                <LogIn className="size-4" /> Log in
              </Link>
            ))}
        </div>
      </div>
    </header>
  );
}
