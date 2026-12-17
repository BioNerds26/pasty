import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, Eye, EyeOff, LoaderCircle, Lock, TriangleAlert } from "lucide-react";

import { AuthLayout, Field, FormError, inputClass } from "../components/AuthLayout";
import DodoSays from "../components/DodoSays";
import { guestAnswerCount, guestBoard } from "../lib/guest";
import { normalizeRef, readStoredRef, storeRef } from "../lib/referral";
import { BOARDS, boardLabel } from "../lib/practice";
import { supabase } from "../lib/supabase";
import { cx } from "../lib/utils";
import {
  isValidEmail,
  isValidPhone,
  isValidUsername,
  normalizeEmail,
  normalizePhone,
  normalizeUsername,
} from "../lib/username";

const YEARS = ["Year 9", "Year 10", "Year 11", "Year 12", "Other"];

// The one thing Dodo says on the first screen: her name, and the question the form is about to ask.
export const DODO_SIGNUP_LINE = "I'm Dodo. What are you studying?";

// The board to preselect: from the link (/signup?board=...) first, otherwise the one practised as a guest
function initialBoard(fromLink) {
  const known = (value) => BOARDS.some((b) => b.value === value);
  if (known(fromLink)) return fromLink;
  const saved = guestBoard();
  return known(saved) ? saved : "";
}

const EMAIL_MESSAGES = {
  empty: "Enter your email. · اكتب الإيميل بتاعك.",
  invalid: "That email doesn't look right. · الإيميل ده شكله مش صح.",
};

// "" when the email is fine, otherwise a friendly message
function emailProblem(value) {
  const email = normalizeEmail(value);
  if (!email) return EMAIL_MESSAGES.empty;
  return isValidEmail(email) ? "" : EMAIL_MESSAGES.invalid;
}

// Turns a Supabase signup error into a friendly bilingual message. `kind` lets the page add helpful links.
function signupProblem(err) {
  const msg = String(err?.message || "");
  const code = String(err?.code || "");
  const text = `${code} ${msg}`;
  if (err?.status === 429 || /rate.?limit|only request this after|security purposes/i.test(text)) {
    return { kind: "rate", message: "Please wait a minute and try again. · استنى دقيقة وحاول تاني" };
  }
  if (code === "user_already_exists" || code === "email_exists" || /already (been )?registered|already exists/i.test(msg)) {
    return {
      kind: "email-taken",
      message: "That email is already registered. Log in, or use Forgot password. · الإيميل ده مسجّل قبل كده. سجّل دخول أو استخدم نسيت كلمة السر.",
    };
  }
  if (code === "weak_password" || (/password/i.test(msg) && /(at least|weak|too short|easy to guess|characters)/i.test(msg))) {
    return {
      kind: "weak",
      message: "Choose a stronger password (at least 8 characters). · اختار كلمة سر أقوى (8 حروف على الأقل).",
    };
  }
  if (code === "email_address_invalid" || /email.*(invalid|not valid)|invalid.*email/i.test(msg)) {
    return { kind: "email", message: EMAIL_MESSAGES.invalid };
  }
  // The signup trigger fails with this generic text when the username is already in use
  if (/database error saving new user/i.test(msg)) {
    return {
      kind: "username",
      message: "That username is probably taken. Try another one. · اسم المستخدم ده غالبًا مستخدم، جرّب اسم تاني.",
    };
  }
  if (/failed to fetch|network|load failed/i.test(msg) || err?.name === "AuthRetryableFetchError") {
    return { kind: "network", message: "Check your internet connection and try again. · تأكد من الإنترنت وحاول تاني" };
  }
  return { kind: "other", message: "Something went wrong. Please try again. · حصلت مشكلة، حاول تاني" };
}

export default function Signup() {
  const [params] = useSearchParams();
  const [guestAnswers] = useState(() => guestAnswerCount()); // answers solved before signing up (saved after signup)
  const [form, setForm] = useState({
    board: initialBoard(params.get("board")),
    fullName: "",
    email: "",
    schoolYear: "",
    school: "",
    isUnder18: "",
    phone: "",
    parentPhone: "",
    username: "",
    password: "",
    referral: readStoredRef() ?? "", // optional invite code, prefilled from ?ref=
  });
  const [agreed, setAgreed] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [errorKind, setErrorKind] = useState("");
  const [emailError, setEmailError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [needsActivation, setNeedsActivation] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setErrorKind("");

    const username = normalizeUsername(form.username);
    const email = normalizeEmail(form.email);

    if (!BOARDS.some((b) => b.value === form.board)) {
      setError("Choose your exam board: Cambridge IGCSE 0610 or Edexcel IGCSE 4BI1.");
      return;
    }
    const emailIssue = emailProblem(email);
    if (emailIssue) {
      setEmailError(emailIssue);
      setError(emailIssue);
      return;
    }
    if (username.includes("@")) {
      setError("A username can't contain @. Your email goes in the Email field. · اسم المستخدم مينفعش فيه @. الإيميل بيتكتب في خانة الإيميل.");
      return;
    }
    if (!isValidUsername(username)) {
      setError("Username must be 3 to 20 characters: letters, numbers, dot or underscore.");
      return;
    }
    if (!isValidPhone(form.phone)) {
      setError("Enter a valid WhatsApp number with country code, e.g. +201001234567.");
      return;
    }
    if (!isValidPhone(form.parentPhone)) {
      setError("Enter a valid parent WhatsApp number with country code, e.g. +201001234567.");
      return;
    }
    if (form.isUnder18 !== "yes" && form.isUnder18 !== "no") {
      setError("Tell us if you are under 18. · قولنا لو عندك أقل من 18 سنة.");
      return;
    }
    if (form.password.length < 8) {
      setError("Your password needs at least 8 characters.");
      return;
    }

    if (!agreed) {
      setError("Please agree to the Terms and Privacy Policy to continue. · وافق على الشروط وسياسة الخصوصية للمتابعة.");
      return;
    }

    // Keep the invite code (or forget it if it was cleared); the auth provider sends it once the account has a session
    storeRef(form.referral);

    setSubmitting(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password: form.password,
      options: {
        data: {
          board: form.board,
          full_name: form.fullName.trim(),
          username,
          phone: normalizePhone(form.phone),
          parent_phone: normalizePhone(form.parentPhone),
          school: form.school.trim(),
          school_year: form.schoolYear,
          is_under_18: form.isUnder18 === "yes",
          consent_version: "2026-11",
          consented_at: new Date().toISOString(),
        },
      },
    });
    setSubmitting(false);

    if (error) {
      const problem = signupProblem(error);
      setError(problem.message);
      setErrorKind(problem.kind);
      return;
    }

    // Supabase returns a user with no identities when the email already exists
    if (data.user && data.user.identities?.length === 0) {
      const problem = signupProblem({ code: "user_already_exists" });
      setError(problem.message);
      setErrorKind(problem.kind);
      return;
    }

    // No session means "Confirm email" is still ON in Supabase
    if (!data.session) setNeedsActivation(true);
    // Otherwise the session starts and GuestRoute sends them to /dashboard. Any guest answers are saved to the
    // new account by the auth provider as soon as the profile has loaded.
  }

  if (needsActivation) {
    return (
      <AuthLayout
        title="Almost there"
        subtitle="Your account was created but can't sign in yet."
        footer={
          <Link to="/login" className="font-medium text-primary hover:underline">
            Go to log in
          </Link>
        }
      >
        <div className="flex gap-3 rounded-xl bg-accent p-4 text-sm text-accent-foreground">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <p>
            Site owner: in Supabase, open Authentication, then Providers, then Email, and
            turn off <strong>Confirm email</strong>. Students should be able to start
            practising straight after signing up.
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start practicing IGCSE and O-Level Biology."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {guestAnswers > 0 &&
          (form.board === "" || form.board === guestBoard() ? (
            <p
              role="status"
              className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-800 dark:text-emerald-200"
            >
              <Check className="mt-0.5 size-4 shrink-0" strokeWidth={3} />
              Your {guestAnswers} {guestAnswers === 1 ? "answer" : "answers"} will be saved to your account
            </p>
          ) : (
            <p role="status" className="rounded-xl border border-border bg-muted/50 p-3 text-sm text-muted-foreground">
              Your {guestAnswers} practice {guestAnswers === 1 ? "answer was" : "answers were"} for {boardLabel(guestBoard())}, so
              {guestAnswers === 1 ? " it" : " they"} can only be saved to a {boardLabel(guestBoard())} account.
            </p>
          ))}

        {/* Dodo's one question. It is the board question the form already asked, plus when the
            exam is, and it is the only thing she adds: no tour, no second screen, no typing. */}
        <DodoSays lines={[DODO_SIGNUP_LINE]} />

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">What are you studying?</legend>
          <div role="radiogroup" aria-label="Exam board" className="grid gap-3">
            {BOARDS.map((b) => {
              const selected = form.board === b.value;
              return (
                <button
                  key={b.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setForm((f) => ({ ...f, board: b.value }))}
                  className={cx(
                    "flex items-center gap-3 rounded-xl border p-4 text-left transition",
                    selected
                      ? "border-primary bg-accent ring-2 ring-primary/25"
                      : "border-border bg-background hover:border-primary/60"
                  )}
                >
                  <span
                    className={cx(
                      "flex size-6 shrink-0 items-center justify-center rounded-full border",
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border text-transparent"
                    )}
                  >
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{b.label}</span>
                    <span className="block text-xs text-muted-foreground">{b.blurb}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <Lock className="mt-0.5 size-3.5 shrink-0" />
            Pick the board you sit. You will only see this board's content, and it can't be changed
            later.
          </p>
        </fieldset>

        <Field label="Full name" id="fullName">
          <input
            id="fullName"
            type="text"
            autoComplete="name"
            required
            value={form.fullName}
            onChange={set("fullName")}
            placeholder="Your full name"
            className={inputClass}
          />
        </Field>

        <Field label="Year" id="schoolYear">
          <select
            id="schoolYear"
            required
            value={form.schoolYear}
            onChange={set("schoolYear")}
            className={inputClass}
          >
            <option value="" disabled>
              Select your year
            </option>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </Field>

        <Field label="School" id="school">
          <input
            id="school"
            type="text"
            required
            value={form.school}
            onChange={set("school")}
            placeholder="Your school name"
            className={inputClass}
          />
        </Field>

        <Field label="Your WhatsApp number" id="phone" hint="Include the country code, e.g. +201001234567">
          <input
            id="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            value={form.phone}
            onChange={set("phone")}
            placeholder="+20 100 123 4567"
            className={inputClass}
          />
        </Field>

        <Field
          label="Are you under 18? · عندك أقل من 18 سنة؟"
          id="isUnder18"
          hint="If you are under 18, a parent or guardian has to agree before you use Pasty. · لو عندك أقل من 18 سنة، لازم ولي أمرك يكون موافق."
        >
          <select
            id="isUnder18"
            required
            value={form.isUnder18}
            onChange={set("isUnder18")}
            className={inputClass}
          >
            <option value="" disabled>
              Choose an answer · اختار إجابة
            </option>
            <option value="yes">Yes, I am under 18 · آه، عندي أقل من 18</option>
            <option value="no">No, I am 18 or older · لأ، عندي 18 أو أكتر</option>
          </select>
        </Field>

        <Field
          label="Parent's WhatsApp number"
          id="parentPhone"
          hint="Your parent gets a weekly report on this number. · ولي أمرك بيوصله تقرير أسبوعي على الرقم ده"
        >
          <input
            id="parentPhone"
            type="tel"
            inputMode="tel"
            required
            value={form.parentPhone}
            onChange={set("parentPhone")}
            placeholder="+20 100 123 4567"
            className={inputClass}
          />
        </Field>

        <Field
          label="Email · الإيميل"
          id="email"
          hint="Make sure your email is correct: your password reset code is sent to it. · تأكد إن الإيميل صح لأنه هيوصلك عليه كود استرجاع كلمة السر"
        >
          <input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            dir="ltr"
            required
            value={form.email}
            onChange={(e) => {
              const value = normalizeEmail(e.target.value);
              setForm((f) => ({ ...f, email: value }));
              if (emailError && !emailProblem(value)) setEmailError("");
            }}
            onBlur={() => setEmailError(form.email ? emailProblem(form.email) : "")}
            aria-invalid={Boolean(emailError)}
            placeholder="you@example.com"
            className={inputClass}
          />
          {emailError && (
            <p role="alert" className="text-xs text-destructive">
              {emailError}
            </p>
          )}
        </Field>

        <Field label="Username" id="username" hint="3 to 20 characters: letters, numbers, dot or underscore.">
          <input
            id="username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            required
            value={form.username}
            onChange={(e) =>
              setForm((f) => ({ ...f, username: normalizeUsername(e.target.value) }))
            }
            placeholder="your.username"
            className={inputClass}
          />
        </Field>

        <Field label="Password" id="password" hint="At least 8 characters.">
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={form.password}
              onChange={set("password")}
              placeholder="Create a password"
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

        <Field label="Referral Code (سيبه فاضي لو مش معاك كود دعوة)" id="referral" hint="Optional. If a friend invited you, type their code.">
          <input
            id="referral"
            type="text"
            autoCapitalize="none"
            autoCorrect="off"
            value={form.referral}
            onChange={(e) => setForm((f) => ({ ...f, referral: normalizeRef(e.target.value) }))}
            placeholder="e.g. khaled1626"
            className={inputClass}
          />
        </Field>

        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            required
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-[var(--color-primary)]"
          />
          <span>
            أوافق على{" "}
            <Link to="/terms" target="_blank" className="font-medium text-primary hover:underline">
              الشروط
            </Link>{" "}
            و{" "}
            <Link to="/privacy" target="_blank" className="font-medium text-primary hover:underline">
              سياسة الخصوصية
            </Link>
            <span className="block text-xs text-muted-foreground">I agree to the Terms and the Privacy Policy</span>
          </span>
        </label>

        <FormError message={error} />
        {errorKind === "email-taken" && (
          <p className="-mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <Link to="/login" className="font-medium text-primary hover:underline">
              Log in · سجّل دخول
            </Link>
            <Link to="/forgot-password" className="font-medium text-primary hover:underline">
              Forgot password? · نسيت كلمة السر؟
            </Link>
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-medium text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90 disabled:opacity-60"
        >
          {submitting && <LoaderCircle className="size-4 animate-spin" />}
          Create account
        </button>
      </form>
    </AuthLayout>
  );
}
