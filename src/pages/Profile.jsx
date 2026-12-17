import { useEffect, useState } from "react";
import { Check, ChevronRight, Crown, CreditCard, Download, EllipsisVertical, Eye, EyeOff, FileText, History as HistoryIcon, LoaderCircle, Lock, LogOut, Mail, Moon, Share, ShieldCheck, Sparkles, SquarePlus, Sun, Trash2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { Field, FormError, inputClass } from "../components/AuthLayout";
import Card from "../components/Card";
import Modal from "../components/Modal";
import ParentLinkCard from "../components/ParentLinkCard";
import ReferralCard from "../components/ReferralCard";
import Segmented from "../components/Segmented";
import { useTheme } from "../components/ThemeProvider";
import Toast, { useToast } from "../components/Toast";
import { useAuth } from "../lib/auth";
import { deleteAccount } from "../lib/accountDeletion";
import { UNLOCK_LINE } from "../lib/copyClaims";
import { freeNote, useFreeTopics } from "../lib/freeTopics";
import { formatDate } from "../lib/plan";
import { boardLabel } from "../lib/practice";
import { usePWAInstall } from "../lib/usePWAInstall";
import { supabase } from "../lib/supabase";
import { useUpgrade } from "../lib/upgrade";
import { cx } from "../lib/utils";
import { isSyntheticEmail, isValidEmail, isValidPhone, normalizeEmail, normalizePhone } from "../lib/username";

const YEARS = ["Year 9", "Year 10", "Year 11", "Year 12", "Other"];

const primaryButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60";

function Section({ title, hint, children }) {
  return (
    <Card className="min-w-0 space-y-5 p-4 sm:p-6">
      <div>
        <h2 className="font-semibold tracking-tight">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </Card>
  );
}

function LockedBadge({ label, value }) {
  return (
    <div className="min-w-0">
      <div className="text-sm font-medium">{label}</div>
      <div className="mt-1.5 inline-flex max-w-full items-center gap-2 rounded-full border border-border/60 bg-muted/60 px-3.5 py-2 text-sm">
        <Lock className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate">{value}</span>
      </div>
    </div>
  );
}

/* ----------------------------- subscription ----------------------------- */

function SubscriptionCard() {
  const { profile, plan, isAdmin, isExpired } = useAuth();
  const { openUpgrade } = useUpgrade();
  // Which chapters are free is data (topics.is_free_topic), and it is two per board: chapters 1 and 2
  // on Cambridge, 22 and 23 on Edexcel. Saying "Chapter 1" was wrong for both. While the list loads,
  // the sentence drops the count rather than guess one.
  const freeTopics = useFreeTopics(profile?.board);
  const trial = freeNote(freeTopics, "open as a trial");

  let name = "Free Trial";
  let detail = `${trial ? `${trial} ` : ""}${UNLOCK_LINE}`;
  if (isAdmin) {
    name = "Pasty Pro";
    detail = "Admin account: everything is unlocked.";
  } else if (plan.state === "pro") {
    name = "Pasty Pro";
    detail = plan.expires ? `Active until ${formatDate(plan.expires)}.` : "Active, with no end date.";
  } else if (isExpired) {
    name = "Free Trial";
    detail = `Your Pro plan ended on ${formatDate(plan.expires)}. Renew to unlock everything again.`;
  }
  const pro = isAdmin || plan.state === "pro";

  return (
    <Section title="Subscription">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cx(
              "flex size-11 shrink-0 items-center justify-center rounded-2xl",
              pro ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
            )}
          >
            <Crown className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-lg font-semibold leading-tight">{name}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{detail}</p>
            {profile?.board && <p className="mt-1 text-xs text-muted-foreground">{boardLabel(profile.board)}</p>}
          </div>
        </div>
        {!pro && (
          <button type="button" onClick={() => openUpgrade()} className={primaryButton}>
            <Sparkles className="size-4" /> {isExpired ? "Renew Pro" : "Upgrade to Pro"}
          </button>
        )}
      </div>
    </Section>
  );
}

/* ----------------------------- install app ----------------------------- */

// Shown on this page only (never on the landing page). Hidden once Pasty runs as an installed app.
function InstallCard() {
  const { installed, canPrompt, iosSafari, ios, install } = usePWAInstall();
  const [outcome, setOutcome] = useState("");

  if (installed || outcome === "accepted") return null;

  return (
    <Section title="Install Pasty App" hint="Put Pasty on your home screen. It opens full screen like a normal app and starts faster.">
      {canPrompt ? (
        <button
          type="button"
          onClick={async () => setOutcome(await install())}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-primary px-6 text-sm font-semibold text-primary transition hover:bg-accent"
        >
          <Download className="size-4" /> Install Pasty App
        </button>
      ) : iosSafari ? (
        <ol className="space-y-2.5 rounded-xl bg-muted/60 p-4 text-sm">
          <li className="flex items-start gap-2.5">
            <Share className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>
              Tap <strong>Share</strong> at the bottom of Safari.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <SquarePlus className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>
              Choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
            </span>
          </li>
        </ol>
      ) : ios ? (
        <p className="rounded-xl bg-muted/60 p-4 text-sm">
          Open Pasty in <strong>Safari</strong>, then tap <strong>Share → Add to Home Screen</strong>.
        </p>
      ) : (
        <p className="flex items-start gap-2.5 rounded-xl bg-muted/60 p-4 text-sm">
          <EllipsisVertical className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>
            Open your browser menu and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.
          </span>
        </p>
      )}
      {outcome === "dismissed" && (
        <p className="text-xs text-muted-foreground">No problem. You can install it any time from here.</p>
      )}
    </Section>
  );
}

/* ----------------------------- account details ----------------------------- */

function DetailsCard({ onSaved }) {
  const { user, profile, patchProfile } = useAuth();
  const [form, setForm] = useState({
    full_name: profile.full_name ?? "",
    school: profile.school ?? "",
    school_year: profile.school_year ?? "",
    phone: profile.phone ?? "",
    parent_phone: profile.parent_phone ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const years = form.school_year && !YEARS.includes(form.school_year) ? [form.school_year, ...YEARS] : YEARS;
  const changed = Object.keys(form).some((k) => form[k] !== (profile[k] ?? ""));

  async function onSubmit(e) {
    e.preventDefault();
    if (saving) return;
    setError("");
    const full_name = form.full_name.trim();
    if (full_name.length < 2) return setError("Please enter your full name.");
    if (!isValidPhone(form.phone)) return setError("Enter a valid WhatsApp number with country code, e.g. +201001234567.");
    if (!isValidPhone(form.parent_phone))
      return setError("Enter a valid parent WhatsApp number with country code, e.g. +201001234567.");

    const patch = {
      full_name,
      school: form.school.trim(),
      school_year: form.school_year,
      phone: normalizePhone(form.phone),
      parent_phone: normalizePhone(form.parent_phone),
    };
    setSaving(true);
    const { error: dbError } = await supabase.from("profiles").update(patch).eq("id", user.id);
    setSaving(false);
    if (dbError) return setError("Your details could not be saved. Please try again.");
    patchProfile(patch);
    setForm({ ...form, ...patch });
    onSaved("Your details were saved");
  }

  return (
    <Section title="Account details" hint="Your username and exam board are locked. Ask us on WhatsApp if one is wrong.">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <LockedBadge label="Username" value={`@${profile.username}`} />
          <LockedBadge label="Exam board" value={boardLabel(profile.board)} />
        </div>

        <Field label="Full name" id="full_name">
          <input id="full_name" required value={form.full_name} onChange={set("full_name")} className={inputClass} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="School" id="school">
            <input id="school" value={form.school} onChange={set("school")} className={inputClass} />
          </Field>
          <Field label="Year" id="school_year">
            <select id="school_year" value={form.school_year} onChange={set("school_year")} className={inputClass}>
              <option value="">Choose your year</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your WhatsApp number" id="phone" hint="With country code, e.g. +201001234567">
            <input id="phone" type="tel" dir="ltr" required value={form.phone} onChange={set("phone")} className={inputClass} />
          </Field>
          <Field label="Parent's WhatsApp number" id="parent_phone" hint="Weekly progress reports are sent here">
            <input
              id="parent_phone"
              type="tel"
              dir="ltr"
              required
              value={form.parent_phone}
              onChange={set("parent_phone")}
              className={inputClass}
            />
          </Field>
        </div>

        <FormError message={error} />
        <button type="submit" disabled={saving || !changed} className={primaryButton}>
          {saving && <LoaderCircle className="size-4 animate-spin" />} Save changes
        </button>
      </form>
    </Section>
  );
}

/* ----------------------------- email ----------------------------- */

// Legacy accounts (made before real emails) have a placeholder email, so they see "Add a recovery email".
// Everybody else sees their email and a quiet "Change email". Both use the same call: Supabase emails a
// confirmation link to the NEW address, and the change only counts once it is opened.
function EmailCard({ onSaved }) {
  const { user } = useAuth();
  const current = user?.email ?? "";
  const legacy = isSyntheticEmail(current);
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState(""); // the address a confirmation was just sent to
  const pending = sentTo || user?.new_email || ""; // still waiting for the student to open the link

  async function onSubmit(e) {
    e.preventDefault();
    if (saving) return;
    setError("");
    const next = normalizeEmail(email);
    if (!isValidEmail(next)) return setError("That email doesn't look right. · الإيميل ده شكله مش صح.");
    if (next === current.toLowerCase()) return setError("That is already your email. · ده الإيميل الحالي بتاعك.");

    setSaving(true);
    const { data, error: authError } = await supabase.auth.updateUser(
      { email: next },
      { emailRedirectTo: `${window.location.origin}/profile` }
    );
    setSaving(false);

    if (authError) {
      const text = `${authError.code || ""} ${authError.message || ""}`;
      if (/email_exists|already (been )?registered|already (in use|exists)/i.test(text)) {
        setError("That email is already used by another account. · الإيميل ده مستخدم في حساب تاني.");
      } else if (authError.status === 429 || /rate.?limit|only request this after|security purposes/i.test(text)) {
        setError("Please wait a minute and try again. · استنى دقيقة وحاول تاني.");
      } else if (/failed to fetch|network|load failed/i.test(text)) {
        setError("Check your internet connection and try again. · تأكد من الإنترنت وحاول تاني.");
      } else if (/same_email|different from the current|should be different/i.test(text)) {
        setError("That is already your email. · ده الإيميل الحالي بتاعك.");
      } else {
        setError("The email could not be changed. Please try again. · الإيميل متغيّرش. حاول تاني.");
      }
      return;
    }

    setEditing(false);
    setEmail("");
    if (data?.user?.new_email) {
      setSentTo(next); // waiting for the confirmation link
    } else {
      onSaved("Email updated"); // this project applied it straight away
    }
  }

  const form = (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field label="Email · الإيميل" id="account_email" hint="تأكد إن الإيميل صح لأنه هيوصلك عليه كود استرجاع كلمة السر">
        <input
          id="account_email"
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
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving || !email.trim()} className={primaryButton}>
          {saving ? <LoaderCircle className="size-4 animate-spin" /> : <Mail className="size-4" />}
          {legacy ? "Add email · ضيف الإيميل" : "Save email · احفظ الإيميل"}
        </button>
        {(editing || pending) && (
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              setError("");
              setEmail("");
            }}
            className="text-sm font-medium text-muted-foreground hover:text-foreground hover:underline"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );

  const pendingNote = (
    <div role="status" className="space-y-1.5 rounded-xl border border-border bg-accent p-4 text-sm text-accent-foreground">
      <p dir="auto" className="leading-relaxed">
        هنبعتلك رسالة تأكيد على الإيميل الجديد، افتحها وأكّد.
      </p>
      <p className="text-xs opacity-80">We sent a confirmation message to the new address. Open it to finish.</p>
      <p dir="ltr" className="break-all text-sm font-semibold">
        {pending}
      </p>
      <p dir="auto" className="text-xs opacity-80">
        لحد ما تأكّد، كمّل دخول عادي. · Until you confirm, keep logging in as usual.
      </p>
    </div>
  );

  if (legacy) {
    return (
      <Section
        title="Add your recovery email · ضيف إيميل لاسترجاع حسابك"
        hint="Your account has no real email yet, so you could not reset your password by yourself. You keep logging in with your username."
      >
        <p dir="auto" className="text-sm leading-relaxed text-muted-foreground">
          حسابك لسه من غير إيميل حقيقي، فمش هتقدر تسترجع كلمة السر لوحدك. ضيف إيميلك دلوقتي.
        </p>
        {pending && !editing ? (
          <>
            {pendingNote}
            <button type="button" onClick={() => setEditing(true)} className="text-sm font-medium text-primary hover:underline">
              Use a different email · إيميل تاني
            </button>
          </>
        ) : (
          form
        )}
      </Section>
    );
  }

  return (
    <Section title="Email · الإيميل" hint="Your password reset code is sent to this address.">
      <div className="min-w-0">
        <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-border/60 bg-muted/60 px-3.5 py-2 text-sm">
          <Mail className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate" dir="ltr">
            {current}
          </span>
        </div>
      </div>
      {pending && !editing && pendingNote}
      {editing ? (
        form
      ) : (
        <button type="button" onClick={() => setEditing(true)} className="text-sm font-medium text-primary hover:underline">
          Change email · غيّر الإيميل
        </button>
      )}
    </Section>
  );
}

/* ----------------------------- study preferences ----------------------------- */

function PreferencesCard({ onSaved, onError }) {
  const { user, profile, patchProfile } = useAuth();
  const { theme, setTheme } = useTheme();
  const layout = profile.practice_layout === "vertical" ? "vertical" : "single";
  const [saving, setSaving] = useState(false);

  async function chooseLayout(value) {
    if (value === layout || saving) return;
    const before = profile.practice_layout ?? "single";
    patchProfile({ practice_layout: value }); // show it straight away
    setSaving(true);
    const { error } = await supabase.from("profiles").update({ practice_layout: value }).eq("id", user.id);
    setSaving(false);
    if (error) {
      patchProfile({ practice_layout: before });
      if (/practice_layout/i.test(error.message || "")) {
        // The column is missing. The fix is to run supabase/profile-settings.sql, which is the owner's job
        // and not something a student should read: the console keeps the diagnosis, the student gets a sentence.
        console.error("practice_layout is missing from the database", error);
        onError("This setting is not available yet. Your other settings are unaffected.");
      } else {
        onError("That setting could not be saved. Please try again.");
      }
      return;
    }
    onSaved(value === "vertical" ? "Questions now scroll in one page" : "One question at a time");
  }

  return (
    <Section title="Study preferences">
      <div className="space-y-2">
        <p className="text-sm font-medium">Practice layout</p>
        <Segmented
          label="Practice layout"
          value={layout}
          onChange={chooseLayout}
          options={[
            { value: "single", label: "Single" },
            { value: "vertical", label: "Vertical" },
          ]}
        />
        <p className="text-xs text-muted-foreground">
          {layout === "single"
            ? "Single: one question per screen, with Previous and Next."
            : "Vertical: every question of a session in one page that you scroll down."}
        </p>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">Theme</p>
        <div role="radiogroup" aria-label="Theme" className="inline-flex rounded-full border border-border bg-card p-1">
          {[
            { value: "light", label: "Light", icon: Sun },
            { value: "dark", label: "Dark", icon: Moon },
          ].map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={theme === value}
              onClick={() => setTheme(value)}
              className={cx(
                "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition",
                theme === value ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
      </div>
    </Section>
  );
}

/* ----------------------------- password ----------------------------- */

function PasswordCard({ onSaved }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    if (saving) return;
    setError("");
    if (password.length < 8) return setError("Your new password needs at least 8 characters.");
    if (password !== confirm) return setError("The two passwords do not match.");
    setSaving(true);
    const { error: authError } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (authError) {
      setError(
        /different from the old/i.test(authError.message)
          ? "Choose a password you have not used before."
          : authError.message || "The password could not be changed. Please try again."
      );
      return;
    }
    setPassword("");
    setConfirm("");
    onSaved("Password changed");
  }

  return (
    <Section title="Change password" hint="You stay logged in on this device.">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="New password" id="new_password">
            <div className="relative">
              <input
                id="new_password"
                type={show ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputClass} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
              >
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </Field>
          <Field label="Confirm new password" id="confirm_password">
            <input
              id="confirm_password"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>
        <FormError message={error} />
        <button type="submit" disabled={saving || !password} className={primaryButton}>
          {saving ? <LoaderCircle className="size-4 animate-spin" /> : <Check className="size-4" />} Update password
        </button>
      </form>
    </Section>
  );
}

/* ----------------------------- shortcuts ----------------------------- */

function ShortcutsCard() {
  const { isAdmin } = useAuth();
  const items = [
    { to: "/history", label: "History", sub: "Your recent attempts", icon: HistoryIcon },
    { to: "/report", label: "Parent report", sub: "Print or send to your parent", icon: FileText },
    { to: "/settings/billing", label: "Billing & plan", sub: "Your subscription and payments", icon: CreditCard },
    ...(isAdmin ? [{ to: "/admin", label: "Admin panel", sub: "Questions, reports and students", icon: ShieldCheck }] : []),
  ];
  return (
    <Section title="More">
      <ul className="-my-1 divide-y divide-border/60">
        {items.map(({ to, label, sub, icon: Icon }) => (
          <li key={to}>
            <Link to={to} className="flex min-w-0 items-center gap-3 py-3 transition hover:text-primary">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{label}</span>
                <span className="block truncate text-xs text-muted-foreground">{sub}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 opacity-60" />
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* ----------------------------- danger zone ----------------------------- */

// Permanently deletes the signed-in student's account. Admin accounts never see this card.
function DeleteAccountModal({ open, onClose }) {
  const navigate = useNavigate();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) {
      setTyped("");
      setError("");
      setBusy(false);
    }
  }, [open]);

  async function confirm() {
    if (typed !== "DELETE" || busy) return;
    setBusy(true);
    setError("");
    const result = await deleteAccount({ mode: "self" });
    if (!result.ok) {
      setBusy(false);
      setError(result.error);
      return;
    }
    await supabase.auth.signOut();
    navigate("/", { replace: true });
  }

  return (
    <Modal open={open} onClose={busy ? () => {} : onClose} title="Delete your account · حذف الحساب" maxWidth="max-w-lg">
      <div className="space-y-4 text-sm">
        <p className="font-medium text-red-600 dark:text-red-400">
          This permanently erases your account, your progress, your answers, bookmarks, study plan and subscription
          data. It cannot be undone.
        </p>
        <p className="text-muted-foreground" dir="rtl">
          هيتم مسح حسابك نهائياً: تقدمك وإجاباتك وإشاراتك المرجعية وخطة المذاكرة وبيانات اشتراكك. ومش هينفع ترجع الحاجة دي تاني.
        </p>
        <Field label="Type DELETE to confirm · اكتب DELETE للتأكيد" id="delete-confirm">
          <input
            id="delete-confirm"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            className={inputClass}
            placeholder="DELETE"
          />
        </Field>
        <FormError message={error} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="inline-flex h-11 items-center justify-center rounded-xl border border-border px-5 text-sm font-medium transition hover:bg-muted disabled:opacity-60"
          >
            Cancel · إلغاء
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={typed !== "DELETE" || busy}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-red-600 px-5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            Delete My Account / حذف حسابي نهائياً
          </button>
        </div>
      </div>
    </Modal>
  );
}

function DeleteAccountCard() {
  const { isAdmin } = useAuth();
  const [open, setOpen] = useState(false);
  if (isAdmin) return null;
  return (
    <Section
      title="Danger zone · منطقة الخطر"
      hint="Deleting your account removes everything Pasty has saved for you. This cannot be undone."
    >
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-500/60 bg-transparent text-sm font-semibold text-red-600 transition hover:bg-red-500/10 dark:text-red-400"
      >
        <Trash2 className="size-4" /> Delete My Account / حذف حسابي نهائياً
      </button>
      <DeleteAccountModal open={open} onClose={() => setOpen(false)} />
    </Section>
  );
}

/* ----------------------------- page ----------------------------- */

export default function Profile() {
  const { user, profile, profileLoading, signOut } = useAuth();
  const { toast, show, dismiss } = useToast();
  const legacyEmail = isSyntheticEmail(user?.email);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  if (profileLoading || !profile) {
    return <p className="py-24 text-center text-sm text-muted-foreground">Loading your profile…</p>;
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-2xl space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Profile &amp; settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Your plan, your details and how Pasty works for you.</p>
      </div>

      <SubscriptionCard />
      <ReferralCard />
      {legacyEmail && <EmailCard onSaved={show} />}
      <ParentLinkCard />
      <InstallCard />
      <DetailsCard onSaved={show} />
      {!legacyEmail && <EmailCard onSaved={show} />}
      <PreferencesCard onSaved={show} onError={(m) => show(m, "error")} />
      <PasswordCard onSaved={show} />
      <ShortcutsCard />

      <button
        type="button"
        disabled={leaving}
        onClick={() => {
          setLeaving(true);
          signOut();
        }}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-red-500/60 bg-transparent text-sm font-semibold text-red-600 transition hover:bg-red-500/10 disabled:opacity-60 dark:text-red-400"
      >
        {leaving ? <LoaderCircle className="size-4 animate-spin" /> : <LogOut className="size-4" />} Log out
      </button>

      <DeleteAccountCard />

      <Toast toast={toast} onClose={dismiss} />
    </div>
  );
}
