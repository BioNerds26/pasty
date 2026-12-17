import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LoaderCircle, MessageCircle, RotateCw, UserX } from "lucide-react";

import { useAuth } from "../lib/auth";
import { WHATSAPP_NUMBER, waDigits } from "../lib/plan";

// Shown when the student is signed in but there is no profile behind the session.
//
// This used to be a white screen or a loading skeleton that never ended: the profile request came
// back with no row, nothing was thrown, and every page that needs a board waited for a profile that
// was never coming. Two ways in: the account was deleted and its token is still valid until it
// expires, or the profile write behind a signup never landed. Both end here, with words.
const waUrl = `https://wa.me/${waDigits(WHATSAPP_NUMBER)}?text=${encodeURIComponent(
  "Hello Pasty! I am signed in but the site says it cannot open my account. · مسجل دخول بس الموقع بيقول مش قادر يفتح حسابي."
)}`;

export default function ProfileProblem({ state = "missing" }) {
  const { retryProfile, signOut, user } = useAuth();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(false);

  const retry = async () => {
    setChecking(true);
    retryProfile();
    // Give the provider a moment before the button goes back to normal; the page swaps itself out
    // when the profile arrives, so this only matters when it does not.
    setTimeout(() => setChecking(false), 2500);
  };

  const leave = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  const failed = state === "error";

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
        <UserX className="size-7" />
      </span>

      <h1 className="mt-5 text-2xl font-semibold tracking-tight">
        {failed ? "We couldn't load your account" : "We can't open your account"}
      </h1>

      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {failed
          ? "Something went wrong while Pasty was reading your profile. Your answers are safe. Try again in a moment."
          : "You are signed in, but there is no profile behind this sign-in. That usually means the account was deleted, or it never finished saving when it was created."}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground" dir="rtl">
        {failed
          ? "حصلت مشكلة وإحنا بنقرا بيانات حسابك. إجاباتك في أمان. جرّب تاني بعد لحظة."
          : "انت مسجل دخول، بس مفيش بيانات حساب ورا التسجيل ده. غالبًا الحساب اتمسح، أو بياناته ما اتحفظتش وقت التسجيل."}
      </p>

      {user?.email && (
        <p className="mt-3 text-xs text-muted-foreground" dir="ltr">
          Signed in as {user.email}
        </p>
      )}

      <div className="mt-7 flex w-full flex-col gap-2.5">
        <button
          type="button"
          onClick={retry}
          disabled={checking}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
        >
          {checking ? <LoaderCircle className="size-4 animate-spin" /> : <RotateCw className="size-4" />}
          {checking ? "Checking…" : "Try again"}
        </button>

        <button
          type="button"
          onClick={leave}
          className="inline-flex h-11 items-center justify-center rounded-xl border border-border/60 px-6 text-sm font-semibold transition hover:border-foreground/25"
        >
          Sign out
        </button>

        <a
          href={waUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-1 inline-flex items-center justify-center gap-2 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          <MessageCircle className="size-4" /> Message us on WhatsApp
        </a>
      </div>
    </div>
  );
}
