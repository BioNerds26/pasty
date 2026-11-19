import { CircleAlert } from "lucide-react";
import { isSupabaseConfigured } from "../lib/supabase";

export const inputClass =
  "h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm outline-none transition placeholder:text-muted-foreground/70 focus:border-ring focus:ring-2 focus:ring-ring/25";

export function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col py-6 sm:py-12">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>

        {!isSupabaseConfigured && (
          <div className="mt-5 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            Supabase keys are missing. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
            in Cloudflare, then rebuild.
          </div>
        )}

        <div className="mt-6">{children}</div>
      </div>
      <p className="mt-5 text-center text-sm text-muted-foreground">{footer}</p>
    </div>
  );
}

export function Field({ label, id, hint, children }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function FormError({ message }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
