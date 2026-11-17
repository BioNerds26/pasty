import { useEffect, useRef, useState } from "react";
import { Check, Copy, Gift } from "lucide-react";

import { cx } from "../lib/utils";

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const box = document.createElement("textarea");
      box.value = text;
      box.setAttribute("readonly", "");
      box.style.position = "fixed";
      box.style.opacity = "0";
      document.body.appendChild(box);
      box.select();
      const ok = document.execCommand("copy");
      box.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

// The student's personal referral code with a one-tap Copy button.
// `celebrate` = the bigger, first-time version (welcome screen).
export default function ReferralCard({ code, celebrate = false, className }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (!code) return null;

  async function copy() {
    if (!(await copyText(code))) return;
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section
      className={cx(
        "min-w-0 rounded-2xl border p-4 sm:p-6",
        celebrate ? "border-primary/40 bg-primary/5" : "border-border/60 bg-card",
        className
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
          <Gift className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 className="font-semibold tracking-tight">{celebrate ? "🎉 Your personal referral code is ready!" : "Your referral code"}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Share it with your classmates. When they sign up with your code, you both get a discount on Pasty Pro packages.
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span
          dir="ltr"
          className="min-w-0 select-all truncate rounded-xl border border-border bg-background px-4 py-2.5 font-mono text-xl font-semibold tracking-wider"
        >
          {code}
        </span>
        <button
          type="button"
          onClick={copy}
          className={cx(
            "inline-flex h-11 min-w-32 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition",
            copied
              ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : "border-border bg-background hover:border-primary hover:text-primary"
          )}
        >
          {copied ? <Check className="size-4" strokeWidth={3} /> : <Copy className="size-4" />}
          <span aria-live="polite">{copied ? "Copied!" : "Copy code"}</span>
        </button>
      </div>
    </section>
  );
}

// A slim, dismissible notice for the dashboard. It shows once for each student, until they close it.
export function ReferralBanner({ userId, code }) {
  const key = `pasty_referral_banner_${userId}`;
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(key) === "1";
    } catch {
      return false;
    }
  });
  const [copied, setCopied] = useState(false);

  if (!code || hidden) return null;

  function close() {
    setHidden(true);
    try {
      localStorage.setItem(key, "1");
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm sm:px-5">
      <Gift className="size-4 shrink-0 text-primary" />
      <p className="min-w-0 flex-1 basis-56">
        <strong className="font-semibold">Your referral code:</strong>{" "}
        <code dir="ltr" className="rounded bg-background px-1.5 py-0.5 font-mono font-semibold">
          {code}
        </code>{" "}
        <span className="text-muted-foreground">Share it with classmates and you both get a discount on Pro.</span>
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={async () => {
            if (await copyText(code)) {
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold transition hover:border-primary hover:text-primary"
        >
          {copied ? <Check className="size-3.5" strokeWidth={3} /> : <Copy className="size-3.5" />}
          {copied ? "Copied!" : "Copy"}
        </button>
        <button
          type="button"
          onClick={close}
          className="inline-flex h-9 items-center rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition hover:text-foreground"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
