import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";

import { AuthLayout, Field, FormError, inputClass } from "../components/AuthLayout";
import { signInWithIdentifier } from "../lib/auth";

// One generic message for a wrong username, a wrong email and a wrong password: nothing reveals which accounts exist.
const MESSAGES = {
  credentials: "Incorrect username, email or password. · بيانات الدخول غير صحيحة",
  throttled: "Too many attempts. Please wait a few minutes and try again. · استنى كام دقيقة وحاول تاني",
  network: "Check your internet connection and try again. · تأكد من الإنترنت وحاول تاني",
  other: "Something went wrong. Please try again. · حصلت مشكلة، حاول تاني",
};

export default function Login() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);
    const { error: failure } = await signInWithIdentifier(identifier, password);
    setSubmitting(false);
    if (failure) {
      setError(MESSAGES[failure] || MESSAGES.other);
      return;
    }
    // GuestRoute now sends them on: the welcome challenge once, otherwise the dashboard (never straight into practice)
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
        <Field label="Username or email · اسم المستخدم أو الإيميل" id="identifier">
          <input
            id="identifier"
            type="text"
            dir="ltr"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="your.username or you@email.com"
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
          <Link to="/forgot-password" className="text-sm font-medium text-primary hover:underline">
            Forgot password? · نسيت كلمة السر؟
          </Link>
        </div>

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
