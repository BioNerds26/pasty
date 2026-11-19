import { useEffect, useState } from "react";
import { Check, Copy, KeyRound, LoaderCircle, MessageCircle, RefreshCw } from "lucide-react";

import { FormError, inputClass } from "../AuthLayout";
import Modal from "../Modal";
import { supabase } from "../../lib/supabase";
import { normalizeWhatsApp, whatsAppLink } from "../../lib/weeklyReport";
import { cx } from "../../lib/utils";

// No look-alike letters (0/O, 1/l/I) so the password is easy to read out or type from a message
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function makePassword(length = 10) {
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (n) => ALPHABET[n % ALPHABET.length]).join("");
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// Admin sets a new temporary password for a student (runs the admin_reset_password SQL function).
export default function ResetPasswordModal({ student, onClose, onDone }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(null); // the password that was set
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (student) {
      setPassword(makePassword());
      setError("");
      setSaved(null);
      setCopied(false);
    }
  }, [student]);

  if (!student) return null;

  const wa = normalizeWhatsApp(student.phone);
  const first = String(student.full_name || "").trim().split(/\s+/)[0] || "there";
  const message = (pw) =>
    [
      `Hello ${first}, your Pasty password has been reset.`,
      "",
      `Username: ${student.username}`,
      `Temporary password: ${pw}`,
      "",
      "Log in at Pasty.site with these details.",
    ].join("\n");

  async function save(e) {
    e.preventDefault();
    if (busy) return;
    if (password.length < 8) return setError("Use at least 8 characters.");
    setBusy(true);
    setError("");
    const { error: dbError } = await supabase.rpc("admin_reset_password", {
      p_student: student.id,
      p_password: password,
    });
    setBusy(false);
    if (dbError) {
      setError(
        /admin_reset_password|schema cache|does not exist/i.test(dbError.message)
          ? "The reset function is not installed yet. Run supabase/prelaunch.sql in the Supabase SQL Editor."
          : dbError.message
      );
      return;
    }
    setSaved(password);
    onDone?.(student);
  }

  async function copy(text) {
    if (await copyText(text)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <Modal open onClose={onClose} title="Reset password" maxWidth="max-w-md">
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <KeyRound className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold">{student.full_name}</p>
            <p className="text-sm text-muted-foreground">@{student.username}</p>
          </div>
        </div>

        {saved ? (
          <>
            <p className="flex items-start gap-2 rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
              <Check className="mt-0.5 size-4 shrink-0" strokeWidth={3} />
              Password changed. The student was signed out of every device. Send them the new one:
            </p>
            <div className="flex items-center gap-2">
              <code dir="ltr" className="min-w-0 flex-1 select-all truncate rounded-xl border border-border bg-background px-4 py-2.5 font-mono text-lg font-semibold tracking-wider">
                {saved}
              </code>
              <button
                type="button"
                onClick={() => copy(saved)}
                className={cx(
                  "inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition",
                  copied ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "border-border hover:border-primary hover:text-primary"
                )}
              >
                {copied ? <Check className="size-4" strokeWidth={3} /> : <Copy className="size-4" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            {wa ? (
              <a
                href={whatsAppLink(wa, message(saved))}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                <MessageCircle className="size-4" /> Send to the student on WhatsApp
              </a>
            ) : (
              <p className="text-xs text-muted-foreground">This student has no usable WhatsApp number saved. Copy the password and send it yourself.</p>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-border text-sm font-medium transition hover:bg-muted"
            >
              Done
            </button>
          </>
        ) : (
          <form onSubmit={save} className="space-y-4">
            <p className="rounded-xl bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
              Students can now reset their own password from the Forgot password page. Use this only if they cannot receive
              emails.
            </p>
            <div className="space-y-1.5">
              <label htmlFor="new-password" className="text-sm font-medium">
                New temporary password
              </label>
              <div className="flex gap-2">
                <input
                  id="new-password"
                  type="text"
                  dir="ltr"
                  autoComplete="off"
                  spellCheck={false}
                  minLength={8}
                  maxLength={72}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value.trim())}
                  className={cx(inputClass, "font-mono")}
                />
                <button
                  type="button"
                  onClick={() => setPassword(makePassword())}
                  title="Make a new random password"
                  aria-label="Make a new random password"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border text-muted-foreground transition hover:border-primary hover:text-primary"
                >
                  <RefreshCw className="size-4" />
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                At least 8 characters. The old password stops working straight away.
              </p>
            </div>
            <FormError message={error} />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
            >
              {busy && <LoaderCircle className="size-4 animate-spin" />}
              Set new password
            </button>
          </form>
        )}
      </div>
    </Modal>
  );
}
