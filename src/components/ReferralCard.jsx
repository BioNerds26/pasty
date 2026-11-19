import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";

import { copyText } from "../lib/clipboard";
import { referralLink } from "../lib/referral";
import { useAuth } from "../lib/auth";
import Card from "./Card";

const quiet =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border/60 px-4 text-sm font-semibold transition hover:bg-muted";

// "كود الدعوة بتاعك": the student's own invite code, with Copy and Share link.
// No automatic discount is promised: the admin applies it by hand.
// Reads profile.referral_code from useAuth(); lives on /profile (below the Subscription card).
// profile.referred_by is untouched here: it is still loaded by lib/auth.jsx for the checkout discount rules.
export default function ReferralCard() {
  const { profile } = useAuth();
  const [copied, setCopied] = useState("");
  const code = profile?.referral_code;
  if (!code) return null;

  const link = referralLink(code);
  const flash = (what) => {
    setCopied(what);
    setTimeout(() => setCopied(""), 2000);
  };

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Pasty", text: "سجّل على Pasty بالكود بتاعي:", url: link });
        return;
      } catch (e) {
        if (e?.name === "AbortError") return;
      }
    }
    if (await copyText(link)) flash("link");
  }

  return (
    <Card className="min-w-0 p-4 sm:p-6">
      <h2 dir="rtl" lang="ar" className="font-semibold tracking-tight">كود الدعوة بتاعك</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">Your invite code</p>
      <div className="mt-4 flex min-w-0 flex-wrap items-center gap-3">
        <span dir="ltr" className="min-w-0 max-w-full select-all break-all rounded-xl border border-border bg-background px-4 py-2.5 font-mono text-lg font-semibold tracking-wider">
          {code}
        </span>
        <button type="button" onClick={async () => (await copyText(code)) && flash("code")} className={quiet}>
          {copied === "code" ? <Check className="size-4" strokeWidth={3} /> : <Copy className="size-4" />}
          {copied === "code" ? "Copied" : "Copy"}
        </button>
        <button type="button" onClick={share} className={quiet}>
          {copied === "link" ? <Check className="size-4" strokeWidth={3} /> : <Share2 className="size-4" />}
          {copied === "link" ? "Link copied" : "Share link"}
        </button>
      </div>
      <p dir="rtl" lang="ar" className="mt-4 text-sm text-muted-foreground">
        لما صاحبك يسجل بالكود بتاعك وتشتركوا، بتاخدوا خصم (بيتطبق من الإدارة)
      </p>
    </Card>
  );
}
