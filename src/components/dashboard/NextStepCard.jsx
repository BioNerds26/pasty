import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Rocket, Users } from "lucide-react";

import { useAuth } from "../../lib/auth";
import { useParentInvite } from "../../lib/parentInvite";
import { fetchMyShare } from "../../lib/parentShare";
import ReferralCard from "../ReferralCard";

const primary =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-90";

// Which single "next step" the dashboard shows, in priority order:
//   1. the 5-minute challenge is not done  2. not Pro and no parent link sent yet  3. the invite-code card
// Returns "challenge" | "parent" | "referral" | null (null while still finding out, or nothing to show).
export function useNextStep() {
  const { profile, isPro, isExpired } = useAuth();
  const [share, setShare] = useState("loading"); // "loading" | undefined (unknown) | null | object

  const challengeDone = profile?.has_completed_challenge !== false;
  const needShare = challengeDone && !isPro;
  useEffect(() => {
    if (!needShare) return;
    let off = false;
    fetchMyShare().then((s) => !off && setShare(s));
    return () => {
      off = true;
    };
  }, [needShare]);

  if (!profile) return null;
  if (!challengeDone) return "challenge";
  if (!isPro || isExpired) {
    if (share === "loading") return null;
    if (!share || !(share.sent_count > 0)) return share === undefined ? "referral" : "parent";
  }
  return profile.referral_code ? "referral" : null;
}

export default function NextStepCard({ step }) {
  const { openInvite } = useParentInvite();
  if (step === "referral") return <ReferralCard />;
  const challenge = step === "challenge";
  return (
    <section className="min-w-0 rounded-2xl border border-border/60 bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            {challenge ? <Rocket className="size-5" /> : <Users className="size-5" />}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Your next step</p>
            <h2 dir="rtl" lang="ar" className="mt-1 text-lg font-semibold tracking-tight">
              {challenge ? "جرّب تحدي الـ 5 دقايق" : "اطلب من ولي أمرك يشترك لك"}
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {challenge
                ? "5 questions to see where you stand, and get a personal study plan."
                : "We prepare your results and a study plan for your parent, ready to send on WhatsApp."}
            </p>
          </div>
        </div>
        {challenge ? (
          <Link to="/welcome-challenge" className={primary}>
            Start <ArrowRight className="size-4" />
          </Link>
        ) : (
          <button type="button" onClick={() => openInvite()} className={primary}>
            اطلب من والدك · Ask my parent
          </button>
        )}
      </div>
    </section>
  );
}
