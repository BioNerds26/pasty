import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, Eye, EyeOff, LoaderCircle, Lock, TriangleAlert } from "lucide-react";

import { AuthLayout, Field, FormError, inputClass } from "../components/AuthLayout";
import { guestAnswerCount, guestBoard } from "../lib/guest";
import { normalizeRef, readStoredRef, storeRef } from "../lib/referral";
import { BOARDS, boardLabel } from "../lib/practice";
import { supabase } from "../lib/supabase";
import { cx } from "../lib/utils";
import {
  isValidPhone,
  isValidUsername,
  normalizePhone,
  normalizeUsername,
  usernameToEmail,
} from "../lib/username";

const YEARS = ["Year 9", "Year 10", "Year 11", "Year 12", "Other"];

// The board to preselect: from the link (/signup?board=...) first, otherwise the one practised as a guest
function initialBoard(fromLink) {
  const known = (value) => BOARDS.some((b) => b.value === value);
  if (known(fromLink)) return fromLink;
  const saved = guestBoard();
  return known(saved) ? saved : "";
}

export default function Signup() {
  const [params] = useSearchParams();
  const [guestAnswers] = useState(() => guestAnswerCount()); // answers solved before signing up (saved after signup)
  const [form, setForm] = useState({
    board: initialBoard(params.get("board")),
    fullName: "",
    schoolYear: "",
    school: "",
    phone: "",
    parentPhone: "",
    username: "",
    password: "",
    referral: readStoredRef() ?? "", // optional invite code, prefilled from ?ref=
  });
  const [agreed, setAgreed] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [needsActivation, setNeedsActivation] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setError("");

    const username = normalizeUsername(form.username);

    if (!BOARDS.some((b) => b.value === form.board)) {
      setError("Choose your exam board: Cambridge IGCSE 0610 or Edexcel IGCSE 4BI1.");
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
      email: usernameToEmail(username),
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
          consent_version: "2026-11",
          consented_at: new Date().toISOString(),
        },
      },
    });
    setSubmitting(false);

    if (error) {
      if (/already registered|already been registered/i.test(error.message)) {
        setError("That username is already taken. Try another one.");
      } else {
        setError(error.message);
      }
      return;
    }

    // Supabase returns a user with no identities when the email already exists
    if (data.user && data.user.identities?.length === 0) {
      setError("That username is already taken. Try another one.");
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
            turn off <strong>Confirm email</strong>. Since students sign up with a
            username, no confirmation email can be sent.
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

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Exam board</legend>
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

        <Field label="Parent's WhatsApp number" id="parentPhone">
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

        <Field label="Referral Code (كود الدعوة، اختياري)" id="referral" hint="Optional. If a friend invited you, type their code.">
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
