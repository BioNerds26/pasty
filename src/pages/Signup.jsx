import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, GraduationCap, LoaderCircle, MailCheck, Users } from "lucide-react";

import { AuthLayout, Field, FormError, inputClass } from "../components/AuthLayout";
import { supabase } from "../lib/supabase";
import { cx } from "../lib/utils";

const ROLES = [
  { value: "student", label: "Student", hint: "I'm studying Biology", icon: GraduationCap },
  { value: "parent", label: "Parent", hint: "I'm following my child", icon: Users },
];

export default function Signup() {
  const [role, setRole] = useState("student");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [childCode, setChildCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Your password needs at least 8 characters.");
      return;
    }
    if (role === "parent" && !childCode.trim()) {
      setError("Enter the parent code from your child's dashboard.");
      return;
    }

    setSubmitting(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          role,
          child_code: role === "parent" ? childCode.trim().toUpperCase() : "",
        },
        emailRedirectTo: `${window.location.origin}/dashboard`,
      },
    });
    setSubmitting(false);

    if (error) {
      // A bad parent code makes the database reject the signup
      if (role === "parent" && /database error/i.test(error.message)) {
        setError(
          "We couldn't find a student with that code. Check it with your child and try again."
        );
      } else if (/already registered/i.test(error.message)) {
        setError("An account with this email already exists. Try logging in.");
      } else {
        setError(error.message);
      }
      return;
    }

    // Supabase returns a user with no identities when the email is already taken
    if (data.user && data.user.identities?.length === 0) {
      setError("An account with this email already exists. Try logging in.");
      return;
    }

    // If email confirmation is ON there is no session yet
    if (!data.session) setCheckEmail(true);
    // If it is OFF, the session starts and GuestRoute sends them to /dashboard
  }

  if (checkEmail) {
    return (
      <AuthLayout
        title="Check your email"
        subtitle={`We sent a confirmation link to ${email.trim()}.`}
        footer={
          <>
            Already confirmed?{" "}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Log in
            </Link>
          </>
        }
      >
        <div className="flex flex-col items-center gap-3 rounded-xl bg-accent p-6 text-center text-accent-foreground">
          <MailCheck className="size-8" />
          <p className="text-sm">
            Open the link in that email to activate your account, then log in.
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
        {/* Role selector */}
        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="I am a">
          {ROLES.map(({ value, label, hint, icon: Icon }) => {
            const selected = role === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setRole(value)}
                className={cx(
                  "flex flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition",
                  selected
                    ? "border-primary bg-accent text-accent-foreground ring-2 ring-primary/25"
                    : "border-border bg-background hover:bg-muted"
                )}
              >
                <Icon className="size-5" />
                <span className="text-sm font-semibold">{label}</span>
                <span className="text-xs text-muted-foreground">{hint}</span>
              </button>
            );
          })}
        </div>

        <Field label="Full name" id="fullName">
          <input
            id="fullName"
            type="text"
            autoComplete="name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your name"
            className={inputClass}
          />
        </Field>

        <Field label="Email" id="email">
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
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
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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

        {role === "parent" ? (
          <Field
            label="Your child's parent code"
            id="childCode"
            hint="Your child can find this code on their Pasty dashboard."
          >
            <input
              id="childCode"
              type="text"
              required
              value={childCode}
              onChange={(e) => setChildCode(e.target.value)}
              placeholder="e.g. 3F9A1C7B"
              className={`${inputClass} font-mono uppercase tracking-widest`}
            />
          </Field>
        ) : (
          <p className="rounded-xl bg-muted p-3 text-xs text-muted-foreground">
            You'll get a personal <strong>parent code</strong> on your dashboard. Share it
            with your parent so they can follow your progress.
          </p>
        )}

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
