import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Eye, EyeOff, LoaderCircle, MailCheck, MessageCircle } from "lucide-react";

import { AuthLayout, Field, FormError, inputClass } from "../components/AuthLayout";
import { WHATSAPP_NUMBER, waDigits } from "../lib/plan";
import { supabase } from "../lib/supabase";
import { isValidEmail, normalizeEmail } from "../lib/username";

// /forgot-password: a PUBLIC page (it sits outside GuestRoute and ProtectedRoute on purpose).
// Step 1: email -> Supabase emails a 6-digit code.  Step 2: the code.  Step 3: a new password.
// Checking the code signs the student in, so this page must not be wrapped in a route that redirects logged-in users:
// they stay on step 3 until the new password is saved.
// Nothing here is ever written to the console or to storage: not the email, not the code.

const COOLDOWN_SECONDS = 60; // Supabase allows one code request per user per 60 seconds
const MIN_PASSWORD = 8; // same rule as Signup and Profile
const MAX_PASSWORD = 72;

const NEUTRAL =
  "لو الإيميل ده مسجّل، هيوصلك كود من 6 أرقام خلال دقيقة. شوف الـ Spam كمان.";
const NEUTRAL_EN = "If that email is registered, a 6-digit code will reach you within a minute. Check Spam too.";

const waUrl = `https://wa.me/${waDigits(WHATSAPP_NUMBER)}?text=${encodeURIComponent(
  "Hello Pasty! I did not receive my password reset code. · لسه مجاليش كود استرجاع كلمة السر."
)}`;

const isRateLimit = (err) =>
  err?.status === 429 || /rate.?limit|only request this after|security purposes/i.test(`${err?.code || ""} ${err?.message || ""}`);
// "For security purposes, you can only request this after 42 seconds": Supabase's per-person wait
const personalWait = (err) => /only request this after/i.test(err?.message || "");
const secondsFrom = (err) => {
  const n = Number(String(err?.message || "").match(/(\d+)\s*seconds?/i)?.[1]);
  return n > 0 && n <= 3600 ? n : COOLDOWN_SECONDS;
};
const isNetwork = (err) =>
  err?.name === "AuthRetryableFetchError" || /failed to fetch|network|load failed/i.test(String(err?.message || ""));

// Arabic keyboards type ٠١٢٣٤٥٦٧٨٩: turn them into 0-9, drop everything else, keep 6 digits
const cleanCode = (value) =>
  String(value ?? "")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/\D/g, "")
    .slice(0, 6);

const primaryButton =
  "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-medium text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90 disabled:opacity-60";
const secondaryButton =
  "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border text-sm font-medium transition hover:border-primary hover:text-primary disabled:opacity-60 disabled:hover:border-border disabled:hover:text-inherit";

function WhatsAppHelp({ children }) {
  return (
    <a
      href={waUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
    >
      <MessageCircle className="size-4 shrink-0" />
      {children}
    </a>
  );
}

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState("email"); // "email" | "code" | "password" | "done"
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState(""); // "a new code was sent" confirmation on step 2
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const redirectTimer = useRef(null);

  // The "send a new code" countdown
  const waiting = cooldownUntil > now;
  const secondsLeft = waiting ? Math.ceil((cooldownUntil - now) / 1000) : 0;
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [waiting, cooldownUntil]);

  useEffect(() => () => clearTimeout(redirectTimer.current), []);

  function startCooldown(seconds = COOLDOWN_SECONDS) {
    const t = Date.now();
    setNow(t);
    setCooldownUntil(t + seconds * 1000);
  }

  // Asks Supabase to email a code. Returns "sent" | "wait" | "limit" | "network" | "invalid".
  // A person who asked a moment ago is treated like a success, so this page never reveals whether the email exists.
  async function requestCode(address) {
    const { error: err } = await supabase.auth.resetPasswordForEmail(address);
    if (!err) {
      startCooldown();
      return "sent";
    }
    if (isRateLimit(err) && personalWait(err)) {
      startCooldown(secondsFrom(err));
      return "wait";
    }
    if (isRateLimit(err)) return "limit";
    if (isNetwork(err)) return "network";
    // Any other failure looks exactly like success (it cannot tell the visitor whether the email exists).
    startCooldown();
    return "sent";
  }

  const LIMIT_MESSAGE = "Too many requests right now. Please wait a few minutes and try again. · استنى كام دقيقة وحاول تاني";
  const NETWORK_MESSAGE = "Check your internet connection and try again. · تأكد من الإنترنت وحاول تاني";

  /* ---------------- step 1: email ---------------- */
  async function onSubmitEmail(e) {
    e.preventDefault();
    if (busy) return;
    setError("");
    const address = normalizeEmail(email);
    if (!address.includes("@")) {
      setError(
        "This page needs your email, not your username. If your account has no email yet, message us on WhatsApp. · هنا بنكتب الإيميل، مش اسم المستخدم. لو حسابك لسه من غير إيميل كلّمنا على واتساب."
      );
      return;
    }
    if (!isValidEmail(address)) {
      setError("That email doesn't look right. · الإيميل ده شكله مش صح.");
      return;
    }
    setEmail(address);
    setBusy(true);
    const result = await requestCode(address);
    setBusy(false);
    if (result === "limit") return setError(LIMIT_MESSAGE);
    if (result === "network") return setError(NETWORK_MESSAGE);
    setCode("");
    setStep("code");
  }

  /* ---------------- step 2: the code ---------------- */
  async function onSubmitCode(e) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setInfo("");
    if (code.length !== 6) {
      setError("The code has 6 digits. · الكود 6 أرقام.");
      return;
    }
    setBusy(true);
    const { data, error: err } = await supabase.auth.verifyOtp({ email, token: code, type: "recovery" });
    setBusy(false);
    if (err || !data?.session) {
      if (err && isRateLimit(err)) return setError(LIMIT_MESSAGE);
      if (err && isNetwork(err)) return setError(NETWORK_MESSAGE);
      setError("Wrong or expired code. Check it, or send a new one. · الكود غلط أو انتهت صلاحيته. راجعه أو ابعت كود جديد.");
      return;
    }
    setCode(""); // never kept
    setStep("password");
  }

  async function onResend() {
    if (busy || waiting) return;
    setError("");
    setInfo("");
    setBusy(true);
    const result = await requestCode(email);
    setBusy(false);
    if (result === "limit") return setError(LIMIT_MESSAGE);
    if (result === "network") return setError(NETWORK_MESSAGE);
    if (result === "wait") return setError("Please wait a little before asking for another code. · استنى شوية قبل ما تطلب كود جديد.");
    setCode("");
    setInfo("A new code was requested. Check your inbox and Spam. · طلبنا كود جديد. شوف الإيميل والـ Spam.");
  }

  /* ---------------- step 3: the new password ---------------- */
  async function onSubmitPassword(e) {
    e.preventDefault();
    if (busy) return;
    setError("");
    if (password.length < MIN_PASSWORD) {
      setError("Your new password needs at least 8 characters. · كلمة السر الجديدة لازم تكون 8 حروف على الأقل.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords do not match. · كلمتين السر مش متطابقين.");
      return;
    }
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    if (err) {
      setBusy(false);
      const text = `${err.code || ""} ${err.message || ""}`;
      if (/session.*missing|not authenticated|jwt|session_not_found/i.test(text) || err.status === 401) {
        setStep("email");
        setPassword("");
        setConfirm("");
        setError("Your reset session ended. Ask for a new code. · انتهت الجلسة. اطلب كود جديد.");
      } else if (/same_password|different from the old/i.test(text)) {
        setError("Choose a password you have not used before. · اختار كلمة سر مستخدمتهاش قبل كده.");
      } else if (/weak_password|at least|weak|easy to guess/i.test(text)) {
        setError("Choose a stronger password (at least 8 characters). · اختار كلمة سر أقوى (8 حروف على الأقل).");
      } else if (isRateLimit(err)) {
        setError(LIMIT_MESSAGE);
      } else if (isNetwork(err)) {
        setError(NETWORK_MESSAGE);
      } else {
        setError("The password could not be saved. Please try again. · كلمة السر متحفظتش. حاول تاني.");
      }
      return;
    }

    // Sign out every OTHER device (an old session of a stolen account stops working). This one stays logged in.
    try {
      await supabase.auth.signOut({ scope: "others" });
    } catch {
      /* the password is already changed: not worth blocking the student */
    }
    setBusy(false);
    setPassword("");
    setConfirm("");
    setStep("done");
    redirectTimer.current = setTimeout(() => navigate("/dashboard", { replace: true }), 2500);
  }

  // Leaving in the middle of step 3: the code already signed them in, so sign out to leave no half-finished reset behind
  async function onCancelReset() {
    try {
      await supabase.auth.signOut();
    } catch {
      /* nothing to do */
    }
    navigate("/login", { replace: true });
  }

  const stepNumber = { email: 1, code: 2, password: 3, done: 3 }[step];
  const titles = {
    email: ["Forgot your password?", "نسيت كلمة السر؟ هنبعتلك كود على إيميلك."],
    code: ["Enter the code", "اكتب الكود اللي وصلك على الإيميل."],
    password: ["Choose a new password", "اختار كلمة سر جديدة."],
    done: ["All set", "كلمة السر اتغيّرت."],
  }[step];

  return (
    <AuthLayout
      title={titles[0]}
      subtitle={
        <span dir="auto" className="block">
          {titles[1]}
        </span>
      }
      footer={
        <Link to="/login" className="font-medium text-primary hover:underline">
          Back to log in · رجوع لتسجيل الدخول
        </Link>
      }
    >
      {step !== "done" && (
        <p className="-mt-2 mb-4 text-xs font-medium text-muted-foreground" aria-label={`Step ${stepNumber} of 3`}>
          {stepNumber} / 3
        </p>
      )}

      {step === "email" && (
        <form onSubmit={onSubmitEmail} className="space-y-4" noValidate>
          <Field label="Email · الإيميل" id="fp-email">
            <input
              id="fp-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              dir="ltr"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={inputClass}
            />
          </Field>
          <FormError message={error} />
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            Send code · ابعت الكود
          </button>
          <p dir="auto" className="text-xs leading-relaxed text-muted-foreground">
            حسابك قديم ومفيهوش إيميل؟ كلّمنا على واتساب ونساعدك.
          </p>
          <WhatsAppHelp>WhatsApp · واتساب</WhatsAppHelp>
        </form>
      )}

      {step === "code" && (
        <form onSubmit={onSubmitCode} className="space-y-4" noValidate>
          <div role="status" className="flex gap-3 rounded-xl bg-accent p-4 text-sm text-accent-foreground">
            <MailCheck className="mt-0.5 size-4 shrink-0" />
            <div className="min-w-0 space-y-1">
              <p dir="auto" className="leading-relaxed">
                {NEUTRAL}
              </p>
              <p className="text-xs opacity-80">{NEUTRAL_EN}</p>
              <p className="break-all text-xs opacity-80" dir="ltr">
                {email}
              </p>
            </div>
          </div>

          <Field label="6-digit code · الكود" id="fp-code">
            <input
              id="fp-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={6}
              dir="ltr"
              autoFocus
              required
              value={code}
              onChange={(e) => setCode(cleanCode(e.target.value))}
              placeholder="••••••"
              className={`${inputClass} text-center font-mono text-xl tracking-[0.5em]`}
            />
          </Field>

          {info && (
            <p role="status" className="text-sm text-muted-foreground">
              {info}
            </p>
          )}
          <FormError message={error} />
          <button type="submit" disabled={busy || code.length !== 6} className={primaryButton}>
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            Verify code · تأكيد الكود
          </button>

          <button type="button" onClick={onResend} disabled={busy || waiting} className={secondaryButton}>
            {waiting
              ? `Send a new code in ${secondsLeft}s · كود جديد بعد ${secondsLeft} ثانية`
              : "Send a new code · ابعت كود جديد"}
          </button>

          <div className="flex flex-col items-start gap-2">
            <button
              type="button"
              onClick={() => {
                setError("");
                setInfo("");
                setCode("");
                setStep("email");
              }}
              className="text-sm font-medium text-primary hover:underline"
            >
              Use a different email · إيميل تاني
            </button>
            <WhatsAppHelp>لسه مجاش الكود؟ كلّمنا على واتساب</WhatsAppHelp>
          </div>
        </form>
      )}

      {step === "password" && (
        <form onSubmit={onSubmitPassword} className="space-y-4" noValidate>
          <Field label="New password · كلمة السر الجديدة" id="fp-password" hint="At least 8 characters. · 8 حروف على الأقل.">
            <div className="relative">
              <input
                id="fp-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                autoFocus
                maxLength={MAX_PASSWORD}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputClass} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </Field>
          <Field label="Confirm new password · تأكيد كلمة السر" id="fp-confirm">
            <input
              id="fp-confirm"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              maxLength={MAX_PASSWORD}
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className={inputClass}
            />
          </Field>
          <FormError message={error} />
          <button type="submit" disabled={busy || !password} className={primaryButton}>
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            Save new password · احفظ كلمة السر
          </button>
          <button type="button" onClick={onCancelReset} className="text-sm font-medium text-muted-foreground hover:text-foreground hover:underline">
            Cancel · إلغاء
          </button>
        </form>
      )}

      {step === "done" && (
        <div className="space-y-4">
          <p
            role="status"
            className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-800 dark:text-emerald-200"
          >
            <Check className="mt-0.5 size-4 shrink-0" strokeWidth={3} />
            <span>
              <span dir="auto" className="block">كلمة السر اتغيّرت وخرجنا حسابك من الأجهزة التانية.</span>
              <span className="block text-xs opacity-80">Your password was changed and your other devices were signed out.</span>
            </span>
          </p>
          <button type="button" onClick={() => navigate("/dashboard", { replace: true })} className={primaryButton}>
            Go to dashboard · كمّل على الداشبورد
          </button>
        </div>
      )}
    </AuthLayout>
  );
}
