import { useState } from "react";
import { Sparkles, TriangleAlert, X } from "lucide-react";
import { useLocation } from "react-router-dom";

import { useAuth } from "../lib/auth";
import { pageWidth } from "../lib/layout";
import { formatDate } from "../lib/plan";
import { useUpgrade } from "../lib/upgrade";
import { cx } from "../lib/utils";

// Shown to students whose Pro plan has ended: treated as Free, with a clear way to renew.
// Can be closed for the rest of the visit; it comes back the next time they open the site.
export default function PlanBanner() {
  const { isExpired, plan } = useAuth();
  const { openUpgrade } = useUpgrade();
  const { pathname } = useLocation();
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem("pasty-renew-hidden") === "1";
    } catch {
      return false;
    }
  });

  // Not on the billing page (it already says this) and not while printing the parent report
  if (!isExpired || hidden || pathname.startsWith("/settings/billing") || pathname === "/report") return null;

  function hide() {
    setHidden(true);
    try {
      sessionStorage.setItem("pasty-renew-hidden", "1");
    } catch {
      /* private mode: it just comes back next page load */
    }
  }

  return (
    <div role="status" className="border-b border-amber-500/40 bg-amber-500/10 print:hidden">
      <div className={cx(pageWidth(pathname), "flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 text-sm")}>
        <TriangleAlert className="size-4 shrink-0 text-amber-600" />
        <p className="min-w-0 flex-1">
          <strong>Your Pro plan ended{plan.expires ? ` on ${formatDate(plan.expires)}` : ""}.</strong> Renew to unlock
          every chapter and all past papers again.
        </p>
        <button
          type="button"
          onClick={() => openUpgrade("Renew to keep practising every chapter and past paper.")}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
        >
          <Sparkles className="size-4" /> Renew
        </button>
        <button
          type="button"
          onClick={hide}
          aria-label="Dismiss"
          className="inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition hover:bg-amber-500/20 hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
