import { useState } from "react";
import { Check, Copy, LoaderCircle, Share2 } from "lucide-react";

import { copyText } from "../lib/clipboard";
import { cancelOrder, normalizeOrder, useWallet } from "../lib/orders";
import { formatEgp } from "../lib/plan";
import { referralLink } from "../lib/referral";
import { useAuth } from "../lib/auth";
import Card from "./Card";

const quiet =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border/60 px-4 text-sm font-semibold transition hover:bg-muted";

// "كود الدعوة بتاعك": the student's own invite code, with Copy and Share link.
// Also shows the referral wallet (my_referral_wallet: credit, confirmed friends) and any pending order, which can be cancelled here.
// Reads profile.referral_code from useAuth(); lives on /profile (below the Subscription card).
// profile.referred_by is used by the order pop-up (pre-filled invite code).
export default function ReferralCard() {
  const { profile } = useAuth();
  const [copied, setCopied] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState(false);
  const code = profile?.referral_code;
  const wallet = useWallet(Boolean(code)); // reloads by itself when an order is created or cancelled
  if (!code) return null;

  const pending = normalizeOrder(wallet?.pending_order);
  const reward = Number(wallet?.reward_per_friend) || 0;
  const floor = Number(wallet?.min_final_price) || 50;

  async function cancelPending() {
    if (cancelling || !pending) return;
    if (!window.confirm("Cancel this order? · تلغي الطلب ده؟")) return;
    setCancelling(true);
    setCancelError(false);
    const { error } = await cancelOrder(pending.id); // success also reloads the wallet through the shared event
    setCancelling(false);
    if (error) setCancelError(true);
  }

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
      {wallet && (
        <div className="mt-5 min-w-0 space-y-3 border-t border-border/60 pt-5">
          <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="min-w-0 rounded-xl border border-border/60 bg-background p-3">
              <p className="text-xs text-muted-foreground">Available credit</p>
              <p dir="ltr" className="mt-1 truncate text-lg font-semibold">
                {formatEgp(Number(wallet.available_credit) || 0)}
              </p>
            </div>
            <div className="min-w-0 rounded-xl border border-border/60 bg-background p-3">
              <p className="text-xs text-muted-foreground">Confirmed friends</p>
              <p className="mt-1 text-lg font-semibold">{Number(wallet.confirmed_friends) || 0}</p>
            </div>
            {Number(wallet.reserved_credit) > 0 && (
              <div className="col-span-2 min-w-0 rounded-xl border border-border/60 bg-background p-3 sm:col-span-1">
                <p className="text-xs text-muted-foreground">Reserved for your pending order</p>
                <p dir="ltr" className="mt-1 truncate text-lg font-semibold">
                  {formatEgp(Number(wallet.reserved_credit))}
                </p>
              </div>
            )}
          </div>

          {pending && (
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/40 bg-primary/5 p-3.5">
              <div className="min-w-0 text-sm">
                <p className="font-semibold">Pending order · طلب مستني الدفع</p>
                <p className="mt-0.5 break-words text-xs text-muted-foreground">
                  <span dir="ltr" className="font-mono font-semibold tracking-wider text-foreground">
                    {pending.ref}
                  </span>{" "}
                  · {pending.plan_name} · <span dir="ltr">{formatEgp(pending.final_price)}</span>
                </p>
                {cancelError && <p className="mt-1 text-xs text-destructive">Couldn't cancel. Try again.</p>}
              </div>
              <button
                type="button"
                onClick={cancelPending}
                disabled={cancelling}
                className="inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border border-border/60 px-3.5 text-sm font-semibold text-destructive transition hover:bg-destructive/10 disabled:opacity-50"
              >
                {cancelling && <LoaderCircle className="size-4 animate-spin" />}
                Cancel Order
              </button>
            </div>
          )}
        </div>
      )}

      <p dir="rtl" lang="ar" className="mt-4 text-sm text-muted-foreground">
        {reward > 0
          ? `كل صديق يسجل بكودك ويشترك بتاخد ${reward} جنيه رصيد، وأقل سعر للطلب ${floor} جنيه`
          : "لما صاحبك يسجل بالكود بتاعك ويشترك، بتاخد رصيد خصم على اشتراكك"}
      </p>
      {reward > 0 && (
        <p className="mt-1 text-xs text-muted-foreground">
          You earn {formatEgp(reward)} credit for every friend who subscribes with your code. The lowest an order can
          cost is {formatEgp(floor)}.
        </p>
      )}
    </Card>
  );
}
