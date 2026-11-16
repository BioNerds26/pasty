import { useEffect, useRef, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import {
  Bookmark,
  BookOpenCheck,
  History as HistoryIcon,
  CalendarCheck,
  CreditCard,
  LayoutDashboard,
  LogIn,
  LogOut,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";

import { useAuth } from "../lib/auth";
import { planOf } from "../lib/plan";
import { boardLabel } from "../lib/practice";
import { useUpgrade } from "../lib/upgrade";
import { cx } from "../lib/utils";
import BrandLogo from "./BrandLogo";
import ThemeToggle from "./ThemeToggle";

const NAV_LINKS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/practice", label: "Practice", icon: BookOpenCheck },
  { to: "/revision", label: "Revision", icon: CalendarCheck },
];

function getInitials(name) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function UserMenu({ user, profile, onSignOut }) {
  const { isAdmin, isPro, isExpired } = useAuth();
  const { openUpgrade } = useUpgrade();
  const plan = planOf(profile);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const name = profile?.full_name || user.user_metadata?.full_name || "Student";
  const handle = profile?.username || user.user_metadata?.username;
  const avatarUrl = user.user_metadata?.avatar_url;

  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const itemClass =
    "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-muted";

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Open user menu"
        aria-expanded={open}
        className="flex size-9 items-center justify-center overflow-hidden rounded-full border border-border bg-accent text-xs font-semibold text-accent-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        {avatarUrl ? (
          <img src={avatarUrl} alt={name} className="size-full object-cover" />
        ) : (
          getInitials(name)
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-56 rounded-xl border border-border/60 bg-popover p-1.5 text-popover-foreground shadow-sm">
          <div className="px-3 py-2">
            <p className="text-sm font-medium">{name}</p>
            {handle && (
              <p className="truncate text-xs text-muted-foreground">@{handle}</p>
            )}
            {profile?.board && (
              <p className="mt-1.5 inline-block rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground">
                {boardLabel(profile.board)}
              </p>
            )}
            {!isAdmin && (
              <p className="mt-1 text-[11px] text-muted-foreground">
                {plan.state === "pro" ? "Pasty Pro" : plan.state === "expired" ? "Pro expired" : "Free plan"}
              </p>
            )}
          </div>
          <div className="my-1 h-px bg-border" />
          {isAdmin && (
            <Link to="/admin" className={itemClass}>
              <ShieldCheck className="size-4" /> Admin panel
            </Link>
          )}
          {!isPro && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                openUpgrade();
              }}
              className={itemClass}
            >
              <Sparkles className="size-4 text-primary" /> {isExpired ? "Renew Pro" : "Upgrade to Pro"}
            </button>
          )}
          <Link to="/bookmarks" className={itemClass}>
            <Bookmark className="size-4" /> Bookmarks
          </Link>
          <Link to="/history" className={itemClass}>
            <HistoryIcon className="size-4" /> History
          </Link>
          <Link to="/settings" className={itemClass}>
            <User className="size-4" /> Profile
          </Link>
          <Link to="/settings/billing" className={itemClass}>
            <CreditCard className="size-4" /> Billing
          </Link>
          <div className="my-1 h-px bg-border" />
          <button
            type="button"
            onClick={onSignOut}
            className={cx(itemClass, "text-destructive")}
          >
            <LogOut className="size-4" /> Log out
          </button>
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const { user, profile, loading, signOut, isPro, isExpired } = useAuth();
  const { openUpgrade } = useUpgrade();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background/80 backdrop-blur-xl print:hidden">
      <div className="mx-auto grid h-16 max-w-7xl grid-cols-2 items-center px-4 sm:px-6 md:grid-cols-[1fr_auto_1fr] lg:px-8">
        {/* Left: logo */}
        <Link to="/" className="flex items-center gap-2.5 justify-self-start">
          <BrandLogo />
          <span className="text-lg font-semibold tracking-tight">Pasty</span>
        </Link>

        {/* Center: primary links (desktop) */}
        <nav className="hidden items-center gap-1 rounded-full border border-border/60 bg-card/60 p-1 md:flex">
          {NAV_LINKS.map(({ to, label, icon: Icon }) => (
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

        {/* Right: theme, upgrade, avatar. On phones the tabs live in the bottom bar. */}
        <div className="flex items-center gap-1.5 justify-self-end">
          <ThemeToggle />

          {!loading && user && profile && !isPro && (
            <button
              type="button"
              onClick={() => openUpgrade()}
              className="hidden h-9 items-center gap-1.5 rounded-full border border-border/60 bg-transparent px-3.5 text-sm font-medium transition hover:bg-muted md:inline-flex"
            >
              <Sparkles className="size-4 text-primary" />
              {isExpired ? "Renew Pro" : "Upgrade to Pro"}
            </button>
          )}

          {!loading &&
            (user ? (
              <UserMenu user={user} profile={profile} onSignOut={signOut} />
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
