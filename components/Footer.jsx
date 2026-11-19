import { Link } from "react-router-dom";

import { useAuth } from "../lib/auth";
import { pageWidth } from "../lib/layout";
import { cx } from "../lib/utils";
import BrandLogo from "./BrandLogo";

const linkClass = "text-sm text-muted-foreground transition hover:text-foreground";

// Quiet footer for the landing page
export default function Footer() {
  const { user } = useAuth();
  return (
    <footer className="border-t border-border/60 print:hidden">
      <div className={cx(pageWidth(), "flex flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between")}>
        <Link to="/" className="flex items-center gap-2.5">
          <BrandLogo />
          <span className="text-lg font-semibold tracking-tight">Pasty</span>
        </Link>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
          <a href="#features" className={linkClass}>
            Features
          </a>
          <a href="#pricing" className={linkClass}>
            Pricing
          </a>
          <Link to="/privacy" className={linkClass}>
            Privacy
          </Link>
          <Link to="/terms" className={linkClass}>
            Terms
          </Link>
          {user ? (
            <Link to="/dashboard" className={linkClass}>
              Dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className={linkClass}>
                Log in
              </Link>
              <Link to="/signup" className={linkClass}>
                Sign up
              </Link>
            </>
          )}
        </nav>
        <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} Pasty. All rights reserved.</p>
      </div>
    </footer>
  );
}
