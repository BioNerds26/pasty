import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, LoaderCircle, MessageCircle } from "lucide-react";

import { AuthLayout, Field, FormError, inputClass } from "../components/AuthLayout";
import { WHATSAPP_NUMBER, waDigits } from "../lib/plan";
import { supabase } from "../lib/supabase";
import { normalizeUsername, usernameToEmail } from "../lib/username";

function friendlyError(message = "") {
  if (/invalid login credentials/i.test(message)) return "Incorrect username or password.";
  return message || "Something went wrong. Please try again.";
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || "/dashboard";

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [forgot, setForgot] = useState(false);

  // Opens WhatsApp to the admin with a password reset request already typed
  const resetUrl = `https://wa.me/${waDigits(WHATSAPP_NUMBER)}?text=${encodeURIComponent(
    [
      "Hello Pasty! I forgot my password and need a reset.",
      "",
      `Username: ${username || "(write your username here)"}`,
      "Full name: ",
      "Year / school: ",
    ].join("\n")
  )}`;

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: usernameToEmail(username),
      password,
    });
    setSubmitting(false);
    if (error) {
      setError(friendlyError(error.message));
      return;
    }
    navigate(from, { replace: true });
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to continue your Biology practice."
      footer={
        <>
          New to Pasty?{" "}
          <Link to="/signup" className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Username" id="username">
          <input
            id="username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            required
            value={username}
            onChange={(e) => setUsername(normalizeUsername(e.target.value))}
            placeholder="your.username"
            className={inputClass}
          />
        </Field>

        <Field label="Password" id="password">
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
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

        <div className="-mt-1 text-right">
          <button
            type="button"
            onClick={() => setForgot((f) => !f)}
            aria-expanded={forgot}
            className="text-sm font-medium text-primary hover:underline"
          >
            Forgot password?
          </button>
        </div>

        {forgot && (
          <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4">
            <p className="text-sm font-semibold">Reset your password on WhatsApp</p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Pasty accounts use a username, not an email, so we reset passwords by hand. Send us a WhatsApp
              message and we will send you a new temporary password.
            </p>
            <a
              href={resetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              <MessageCircle className="size-4" /> Reset via WhatsApp
            </a>
          </div>
        )}

        <FormError message={error} />

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-medium text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90 disabled:opacity-60"
        >
          {submitting && <LoaderCircle className="size-4 animate-spin" />}
          Log in
        </button>
      </form>
    </AuthLayout>
  );
}
