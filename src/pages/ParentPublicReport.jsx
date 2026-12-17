import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Check, Clock, Copy, Flame, Lightbulb, ListChecks, MessageCircle, Play, ShieldCheck, Target } from "lucide-react";

import BrandLogo from "../components/BrandLogo";
import Skeleton from "../components/Skeleton";
import ThemeToggle from "../components/ThemeToggle";
import { AR_PARENT_VIDEO_NOTE, AR_VIDEO_PRO_ITEM } from "../lib/copyClaims";
import { copyText } from "../lib/clipboard";
import { usePilot } from "../lib/maintenance";
import { MIN_ATTEMPTS } from "../lib/planner";
import { INSTAPAY_NUMBER, PLANS, VODAFONE_CASH_NUMBER, WHATSAPP_NUMBER, formatEgp, waDigits } from "../lib/plan";
import { boardLabel } from "../lib/practice";
import { SUPPORT_TITLE, buildSupportTip, scoreStatus } from "../lib/report";
import { TEACHER_BIO, TEACHER_NAME, TEACHER_VIDEO_URL } from "../lib/site";
import { supabase } from "../lib/supabase";
import { cx } from "../lib/utils";

// PUBLIC page for a parent: /p/<token>. No login. It shows the report a student shared (a fixed snapshot saved in the
// database) and how to pay. Everything is read through the get_parent_report() function, which never returns a phone
// number, username, last name, school or student id. React escapes every piece of text: nothing here is ever inserted as HTML.

// ------------------------------------------------------------------
// OWNER: edit this list. It is shown to the parent under "ما اللي هيتفتح بالاشتراك".
// Only list things that exist in the app today (each line below was checked against the code).
// ------------------------------------------------------------------
const PRO_FEATURES = [
  "كل الشابترز بتتفتح، مش بس الشابترز المجانية",
  "كل الـ Past Papers حسب السنة والسيشن (Paper 2 و 4 و 6 لـ Cambridge، و Paper 1B و 2B لـ Edexcel)",
  AR_VIDEO_PRO_ITEM,
  "خطة مراجعة أسبوعية بتتبني على نقط الضعف",
  "وضع الامتحان بالتوقيت، وحل الأسئلة اللي اتغلط فيها تاني",
  "تقرير تقدم لولي الأمر بيتبعت على واتساب أو بيتطبع",
];

const FREE_NOTE = "الشابترز المجانية متاحة دايماً من غير اشتراك.";
const PRIVATE_NOTE = "الرابط ده خاص بيك، متشاركوش مع حد";
const INVALID_MESSAGE = "الرابط منتهي أو غير صحيح، اطلب رابط جديد من صاحب الحساب";

const primaryButton =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700";

/* ------------------------------ reading the data safely ------------------------------ */

const num = (value, max = 1_000_000) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0;
};
const txt = (value, max = 90) => (typeof value === "string" ? value.slice(0, max) : "");

function cleanTopic(t) {
  if (!t || typeof t !== "object") return null;
  const title = txt(t.title);
  if (!title) return null;
  return { code: txt(t.code, 12), title, attempts: Math.round(num(t.attempts)), accuracy: Math.round(num(t.accuracy, 100)) };
}

// The snapshot was written by the student's browser, so it is checked and trimmed before anything is shown
function cleanSnapshot(raw) {
  const s = raw && typeof raw === "object" ? raw : {};
  const t = s.totals && typeof s.totals === "object" ? s.totals : {};
  const list = (value, max) => (Array.isArray(value) ? value.slice(0, max).map(cleanTopic).filter(Boolean) : []);

  const plan = Array.isArray(s.plan)
    ? s.plan
        .slice(0, 7)
        .map((d) =>
          d && typeof d === "object"
            ? {
                day: Math.round(num(d.day, 7)) || 1,
                title: txt(d.title, 120),
                minutes: Math.round(num(d.minutes, 600)),
                topics: Array.isArray(d.topics) ? d.topics.slice(0, 2).map((x) => txt(x)).filter(Boolean) : [],
              }
            : null
        )
        .filter((d) => d && d.title)
    : [];

  const c = s.challenge && typeof s.challenge === "object" ? s.challenge : null;

  return {
    totals: {
      answered: Math.round(num(t.answered)),
      correct: Math.round(num(t.correct)),
      accuracy: Math.round(num(t.accuracy, 100)),
      marks: num(t.marks),
      maxMarks: num(t.maxMarks),
      activeDays: Math.round(num(t.activeDays, 7)),
      streak: t.streak == null ? null : Math.round(num(t.streak, 3650)),
      weekCount: t.weekCount == null ? null : Math.round(num(t.weekCount)),
    },
    topics: list(s.topics, 25),
    strengths: list(s.strengths, 3),
    weaknesses: list(s.weaknesses, 3),
    challenge: c && num(c.total) > 0 ? { score: Math.round(num(c.score, c.total)), total: Math.round(num(c.total)) } : null,
    plan: plan.length > 0 ? plan : null,
  };
}

// An https link only (never javascript: or anything else)
function safeHttpsUrl(value) {
  try {
    const u = new URL(String(value ?? "").trim());
    return u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}

function arabicDate(value) {
  try {
    return new Date(value).toLocaleDateString("ar-EG-u-nu-latn", { dateStyle: "long" });
  } catch {
    return "";
  }
}

// "1 month" etc. in Egyptian Arabic, from the plan's number of months
const durationLabel = (months) =>
  months === 1 ? "لمدة شهر" : months === 2 ? "لمدة شهرين" : months <= 10 ? `لمدة ${months} شهور` : `لمدة ${months} شهر`;

// "وفّر X جنيه" worked out from the monthly price, so it can never disagree with the prices in plan.js
function planBadge(plan) {
  const monthly = PLANS.find((p) => p.months === 1);
  const saving = monthly ? monthly.price * plan.months - plan.price : 0;
  if (plan.best) return "الأكثر توفيراً";
  return saving > 0 ? `وفّر ${saving.toLocaleString("en-US")} جنيه` : null;
}

/* ------------------------------ small pieces ------------------------------ */

function Section({ title, children, className }) {
  return (
    <section className={cx("space-y-3", className)}>
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

// Summary card. tone: "gold" (streak), "blue" (questions), "calm" (everything else)
const STAT_TONES = {
  gold: "border-amber-500/30 bg-amber-500/10",
  blue: "border-primary/25 bg-accent",
  calm: "border-border/60 bg-card",
};

function Stat({ label, value, sub, wide, icon: Icon, tone = "calm", iconClass = "text-primary" }) {
  return (
    <div className={cx("rounded-2xl border p-4", STAT_TONES[tone], wide && "col-span-2")}>
      <div className="flex items-center gap-2">
        {Icon && <Icon className={cx("size-5 shrink-0", iconClass)} aria-hidden="true" />}
        <div className="text-2xl font-semibold tracking-tight">{value}</div>
      </div>
      <div className="mt-1 text-xs font-medium text-muted-foreground">{label}</div>
      {sub && <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

// Calm colours only: strengths are green, chapters needing work are amber. Never red, whatever the percentage.
const TOPIC_COLORS = {
  strong: { text: "text-emerald-600 dark:text-emerald-400", bar: "bg-emerald-500" },
  work: { text: "text-amber-600 dark:text-amber-400", bar: "bg-amber-500" },
  neutral: { text: "text-primary", bar: "bg-primary" },
};

// Topic name with an accuracy bar (CSS only)
function TopicBar({ topic, color }) {
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <bdi className="min-w-0 font-medium">{topic.title}</bdi>
        <span dir="ltr" className={cx("shrink-0 font-semibold", color.text)}>
          {topic.accuracy}%
        </span>
      </div>
      <div
        role="img"
        aria-label={`${topic.accuracy}%`}
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"
      >
        <div className={cx("h-full rounded-full", color.bar)} style={{ width: `${Math.max(topic.accuracy, 2)}%` }} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        اتحل {topic.attempts} سؤال
      </p>
    </li>
  );
}

function TopicList({ title, topics, tone, kind = "neutral", note }) {
  const color = TOPIC_COLORS[kind];
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4 sm:p-5">
      <h3 className={cx("text-sm font-semibold", tone)}>{title}</h3>
      <ul className="mt-4 space-y-4">
        {topics.map((t) => (
          <TopicBar key={`${t.code}-${t.title}`} topic={t} color={color} />
        ))}
      </ul>
      {note && <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{note}</p>}
    </div>
  );
}

// The weekly parent tip (Egyptian Arabic), chosen from the numbers in the snapshot
function SupportCard({ tip }) {
  return (
    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5">
      <h3 className="flex items-center gap-2 text-base font-semibold">
        <Lightbulb className="size-5 shrink-0 text-amber-500" aria-hidden="true" />
        {SUPPORT_TITLE} 💡
      </h3>
      <div className="mt-3 space-y-2.5 text-sm leading-relaxed">
        {tip.paragraphs.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      <div className="mt-4 rounded-xl border border-amber-500/30 bg-background/70 p-3.5">
        <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">جملة تقدر تقولها:</p>
        <p className="mt-1 text-sm font-medium leading-relaxed">«{tip.phrase}»</p>
      </div>
    </div>
  );
}

function CopyNumber({ label, number }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    if (await copyText(number)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4">
      <p className="text-sm font-medium">{label}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <span dir="ltr" className="select-all rounded-xl border border-border bg-background px-4 py-2.5 font-mono text-lg font-semibold tracking-wider">
          {number}
        </span>
        <button
          type="button"
          onClick={copy}
          className={cx(
            "inline-flex h-11 min-w-28 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition",
            copied
              ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : "border-border bg-background hover:border-primary hover:text-primary"
          )}
        >
          {copied ? <Check className="size-4" strokeWidth={3} /> : <Copy className="size-4" />}
          <span aria-live="polite">{copied ? "اتنسخ" : "انسخ الرقم"}</span>
        </button>
      </div>
    </div>
  );
}

/* ------------------------------ the subscription block ------------------------------ */

function Subscribe({ firstName, report }) {
  const [planId, setPlanId] = useState(() => (PLANS.find((p) => p.best) ?? PLANS[0]).id);
  const plan = PLANS.find((p) => p.id === planId) ?? PLANS[0];
  const pilot = usePilot();

  if (report.is_pro) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5">
        <Check className="mt-0.5 size-5 shrink-0 text-emerald-600" strokeWidth={3} />
        <div>
          <p className="font-semibold">تم تفعيل الاشتراك ✓</p>
          <p className="mt-1 text-sm text-muted-foreground">شكراً لثقتك. {firstName ? `حساب ${firstName} ` : "الحساب "}بقى مفتوح على كل المحتوى.</p>
        </div>
      </div>
    );
  }

  const digits = waDigits(WHATSAPP_NUMBER);
  // The student already created an order (price decided by the database): show it with the payment numbers instead of the plan list
  const order = report.pending_order && typeof report.pending_order === "object" ? report.pending_order : null;

  // The pilot, decided by the same flag UpgradeModal and Billing read: no price, no wallet number and no
  // receipt instructions while Pasty is not selling. The offer is worded to match PilotCard, which is what
  // the student sees: not open yet, nothing to pay, message us and we activate a free month.
  // An order the student already placed keeps its payment step below, because that price is a
  // commitment they have already agreed to.
  if (pilot && !order) {
    const pilotText = "عايز أفعّل حساب الطالب على Pasty";
    const pilotUrl = digits ? `https://wa.me/${digits}?text=${encodeURIComponent(pilotText)}` : null;
    return (
      <div className="rounded-2xl border border-border bg-card p-5">
        <p className="font-semibold">مفيش دفع دلوقتي</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Pasty Pro لسه مش مفتوح، ومفيش دفع. كلّمنا على واتساب وبنفعّل للطالب شهر مجاني.
        </p>
        {pilotUrl && (
          <a href={pilotUrl} target="_blank" rel="noopener noreferrer" className={primaryButton + " mt-4"}>
            <MessageCircle className="size-5 shrink-0" />
            كلّمنا على واتساب ونفعّل الحساب
          </a>
        )}
      </div>
    );
  }

  const text = order
    ? `السلام عليكم، أنا ولي أمر ${firstName || "الطالب"}. دفعت اشتراك Pasty (الباقة: ${order.plan_name}، المبلغ: ${order.final_price} جنيه) وده إيصال التحويل. رقم الطلب: ${order.ref}`
    : `السلام عليكم، أنا ولي أمر ${firstName || "الطالب"}. دفعت اشتراك Pasty (الباقة: ${plan.name}) وده إيصال التحويل. كود التقرير: ${report.ref}`;
  const receiptUrl = digits ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : null;

  if (order) {
    return (
      <div className="space-y-5">
        <div className="min-w-0 rounded-2xl border border-primary/40 bg-primary/5 p-5">
          <p className="text-sm font-semibold">
            طلب اشتراك {firstName || "الطالب"} مستني الدفع
          </p>
          <div className="mt-4 flex min-w-0 flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">الباقة</p>
              <p dir="ltr" className="break-words text-start font-semibold">{order.plan_name}</p>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">المبلغ المطلوب</p>
              <p dir="ltr" className="text-start text-2xl font-bold tracking-tight">{formatEgp(order.final_price)}</p>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">رقم الطلب</p>
              <p dir="ltr" className="select-all text-start font-mono text-lg font-bold tracking-[0.2em]">{order.ref}</p>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold">
            1. حوّل <span dir="ltr">{formatEgp(order.final_price)}</span> على فودافون كاش أو إنستاباي
          </h3>
          <div className="grid gap-3">
            <CopyNumber label="فودافون كاش" number={VODAFONE_CASH_NUMBER} />
            <CopyNumber label="إنستاباي" number={INSTAPAY_NUMBER} />
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold">2. ابعت صورة إيصال التحويل على واتساب</h3>
          {receiptUrl ? (
            <a href={receiptUrl} target="_blank" rel="noopener noreferrer" className={primaryButton}>
              <MessageCircle className="size-5" /> ابعت إيصال الدفع على واتساب
            </a>
          ) : (
            <button type="button" disabled className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-muted text-sm font-medium text-muted-foreground">
              رقم التواصل لسه مش متحدد
            </button>
          )}
          <p className="text-xs leading-relaxed text-muted-foreground">
            الرسالة جاهزة فيها الباقة والمبلغ ورقم الطلب ({order.ref}). ضيف صورة الإيصال وابعت. بنفعّل الاشتراك يدوياً بعد ما نتأكد من التحويل.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div role="radiogroup" aria-label="اختار الباقة" className="grid gap-3">
        {PLANS.map((p) => {
          const selected = p.id === planId;
          const badge = planBadge(p);
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setPlanId(p.id)}
              className={cx(
                "flex items-center gap-3 rounded-2xl border p-4 text-start transition active:scale-[0.99]",
                selected ? "border-primary bg-accent ring-2 ring-primary/30" : "border-border/60 bg-card hover:border-primary/60"
              )}
            >
              <span
                aria-hidden="true"
                className={cx(
                  "flex size-5 shrink-0 items-center justify-center rounded-full border-2",
                  selected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"
                )}
              >
                {selected && <Check className="size-3" strokeWidth={4} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span dir="ltr" className="text-sm font-semibold">{p.name}</span>
                  {badge && (
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      {badge}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{durationLabel(p.months)}</span>
              </span>
              <span dir="ltr" className="shrink-0 text-lg font-bold tracking-tight">
                {formatEgp(p.price)}
              </span>
            </button>
          );
        })}
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold">
          1. حوّل <span dir="ltr">{formatEgp(plan.price)}</span> على فودافون كاش أو إنستاباي
        </h3>
        <div className="grid gap-3">
          <CopyNumber label="فودافون كاش" number={VODAFONE_CASH_NUMBER} />
          <CopyNumber label="إنستاباي" number={INSTAPAY_NUMBER} />
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold">2. ابعت صورة إيصال التحويل على واتساب</h3>
        {receiptUrl ? (
          <a href={receiptUrl} target="_blank" rel="noopener noreferrer" className={primaryButton}>
            <MessageCircle className="size-5" /> ابعت إيصال الدفع على واتساب
          </a>
        ) : (
          <button type="button" disabled className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-muted text-sm font-medium text-muted-foreground">
            رقم التواصل لسه مش متحدد
          </button>
        )}
        <p className="text-xs leading-relaxed text-muted-foreground">
          الرسالة جاهزة فيها الباقة وكود التقرير ({report.ref}). ضيف صورة الإيصال وابعت. بنفعّل الاشتراك يدوياً بعد ما نتأكد من التحويل.
        </p>
      </div>
    </div>
  );
}

/* ------------------------------ the page ------------------------------ */

function Header() {
  return (
    <header className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <BrandLogo />
        <span dir="ltr" className="text-lg font-semibold tracking-tight">Pasty</span>
      </div>
      <ThemeToggle />
    </header>
  );
}

export default function ParentPublicReport() {
  const { token } = useParams();
  const [state, setState] = useState({ status: "loading", report: null }); // loading | ready | invalid | error
  const [attempt, setAttempt] = useState(0);

  // This page must never appear in search results, and it is read in Arabic from right to left
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex,nofollow";
    document.head.appendChild(meta);
    const previousTitle = document.title;
    document.title = "تقرير أداء الطالب · Pasty";
    return () => {
      meta.remove();
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading", report: null });
    window.scrollTo({ top: 0 });

    supabase
      .rpc("get_parent_report", { p_token: String(token ?? "") })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setState({ status: "error", report: null });
        else if (!data || typeof data !== "object") setState({ status: "invalid", report: null });
        else setState({ status: "ready", report: data });
      })
      .catch(() => !cancelled && setState({ status: "error", report: null }));

    return () => {
      cancelled = true;
    };
  }, [token, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return (
    <div dir="rtl" lang="ar" className="min-h-screen bg-background text-foreground">
      <div className="mx-auto w-full max-w-xl space-y-8 px-4 py-6 sm:py-10">
        {state.status === "loading" && (
          <div role="status" aria-label="جاري التحميل" className="space-y-6">
            <Header />
            <Skeleton className="h-16 w-full" />
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
            <Skeleton className="h-48 w-full" />
          </div>
        )}

        {(state.status === "invalid" || state.status === "error") && (
          <div className="space-y-8">
            <Header />
            <div className="rounded-2xl border border-border/60 bg-card p-8 text-center">
              <p className="text-base font-medium leading-relaxed">{INVALID_MESSAGE}</p>
              {state.status === "error" && (
                <button
                  type="button"
                  onClick={retry}
                  className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border px-5 text-sm font-semibold transition hover:bg-muted"
                >
                  جرب تاني
                </button>
              )}
            </div>
            <Footer />
          </div>
        )}

        {state.status === "ready" && <Report report={state.report} />}
      </div>
    </div>
  );
}

function Footer({ expiresAt }) {
  return (
    <footer className="space-y-3 border-t border-border/60 pt-6 text-center text-sm text-muted-foreground">
      <p className="flex items-center justify-center gap-1.5 font-medium text-foreground">
        <ShieldCheck className="size-4" /> {PRIVATE_NOTE}
      </p>
      {expiresAt && <p className="text-xs">الرابط شغال لحد {arabicDate(expiresAt)}</p>}
      <p className="flex items-center justify-center gap-4">
        <Link to="/privacy" className="underline-offset-4 hover:text-foreground hover:underline">
          سياسة الخصوصية
        </Link>
        <Link to="/terms" className="underline-offset-4 hover:text-foreground hover:underline">
          الشروط والأحكام
        </Link>
      </p>
      <p dir="ltr" className="text-xs">© {new Date().getFullYear()} Pasty</p>
    </footer>
  );
}

function Report({ report }) {
  const snap = cleanSnapshot(report.snapshot);
  const { totals } = snap;
  const firstName = txt(report.first_name, 30).trim();
  const name = firstName || "ابنك";
  const board = boardLabel(report.board);
  const videoUrl = safeHttpsUrl(TEACHER_VIDEO_URL);
  const hasTeacher = Boolean(TEACHER_NAME || TEACHER_BIO || videoUrl);
  const hasBars = snap.strengths.length > 0 || snap.weaknesses.length > 0;

  const status = scoreStatus(totals.accuracy);
  const tip = buildSupportTip({
    streak: totals.streak,
    weekCount: totals.weekCount,
    accuracy: totals.answered > 0 ? totals.accuracy : null,
    answered: totals.answered,
    board: report.board,
  });

  // Effort first: streak, then questions solved (total + last 7 days in one card), then the score with a reassuring label.
  // The streak card is left out of old snapshots that did not record a streak.
  const lead = [];
  if (totals.streak != null) {
    lead.push(
      <Stat
        key="streak"
        tone="gold"
        icon={Flame}
        iconClass="text-amber-500"
        label="أيام متتالية"
        value={totals.streak}
        sub={totals.streak > 0 ? "مذاكرة يوم ورا يوم" : "بداية السلسلة بسؤال واحد"}
      />
    );
  }
  lead.push(
    <Stat
      key="solved"
      tone="blue"
      icon={ListChecks}
      label="سؤال اتحل"
      value={totals.answered}
      sub={totals.weekCount != null ? `${totals.weekCount} في آخر 7 أيام` : `${totals.correct} إجابة صحيحة`}
    />
  );
  lead.push(
    <Stat
      key="score"
      wide
      icon={Target}
      label="النتيجة الإجمالية"
      value={<span dir="ltr">{totals.accuracy}%</span>}
      sub={status ? status.ar : undefined}
    />
  );

  const more = [{ label: "أيام مذاكرة الأسبوع ده", value: <span dir="ltr">{totals.activeDays} / 7</span> }];
  if (totals.maxMarks > 0) {
    more.push({
      label: "الدرجات",
      value: (
        <span dir="ltr">
          {Math.round(totals.marks * 10) / 10} / {Math.round(totals.maxMarks * 10) / 10}
        </span>
      ),
    });
  }
  if (snap.challenge) {
    more.push({
      label: "تحدي الـ 5 دقايق",
      value: (
        <span dir="ltr">
          {snap.challenge.score} / {snap.challenge.total}
        </span>
      ),
    });
  }

  return (
    <>
      {/* (1) header */}
      <div className="space-y-5">
        <Header />
        <div>
          <h1 className="text-2xl font-semibold leading-snug tracking-tight">
            تقرير أداء {name} في الأحياء (IGCSE) · <bdi>{board}</bdi>
          </h1>
          {report.generated_at && (
            <p className="mt-1.5 text-sm text-muted-foreground">اتجهز في {arabicDate(report.generated_at)}</p>
          )}
        </div>
      </div>

      {/* (2) summary */}
      <Section title="ملخص الأداء">
        {totals.answered === 0 ? (
          <p className="rounded-2xl border border-dashed border-border/60 bg-card p-5 text-sm text-muted-foreground">
            لسه مفيش أسئلة اتحلت.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">{lead}</div>
            <div className="grid grid-cols-2 gap-3">
              {more.map((s, i) => (
                <Stat key={s.label} label={s.label} value={s.value} wide={more.length % 2 === 1 && i === more.length - 1} />
              ))}
            </div>
          </div>
        )}
      </Section>

      {/* (3) strengths and focus */}
      {totals.answered > 0 && (
        <Section title="نقط القوة والنقط اللي محتاجة تركيز">
          {hasBars ? (
            <div className="space-y-3">
              {snap.strengths.length > 0 && (
                <TopicList
                  title="نقط القوة 💪"
                  topics={snap.strengths}
                  kind="strong"
                  tone="text-emerald-600 dark:text-emerald-400"
                />
              )}
              {snap.weaknesses.length > 0 && (
                <TopicList
                  title="محتاج تركيز على"
                  topics={snap.weaknesses}
                  kind="work"
                  tone="text-amber-600 dark:text-amber-400"
                  note={AR_PARENT_VIDEO_NOTE}
                />
              )}
            </div>
          ) : snap.topics.length > 0 ? (
            <TopicList title="الشابترز اللي اتحلت" topics={snap.topics.slice(0, 8)} tone="text-foreground" />
          ) : (
            <p className="rounded-2xl border border-dashed border-border/60 bg-card p-5 text-sm text-muted-foreground">
              محتاجين أسئلة أكتر شوية عشان نحدد نقط القوة والضعف.
            </p>
          )}
        </Section>
      )}

      {/* (3b) how a parent can help this week */}
      {(totals.answered > 0 || totals.weekCount != null) && <SupportCard tip={tip} />}

      {/* (4) the 7-day plan */}
      <Section title="خطة المذاكرة لمدة أسبوع">
        {snap.plan ? (
          <ol className="grid gap-3">
            {snap.plan.map((d) => (
              <li key={d.day} className="rounded-2xl border border-border/60 bg-card p-4">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="rounded-full bg-accent px-2.5 py-1 font-semibold text-accent-foreground">اليوم {d.day}</span>
                  <span className="inline-flex items-center gap-1 text-muted-foreground">
                    <Clock className="size-3.5" /> {d.minutes} دقيقة
                  </span>
                </div>
                <p className="mt-3 text-sm font-semibold leading-relaxed">{d.title}</p>
                {d.topics.map((t) => (
                  <p key={t} className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Play className="size-3 shrink-0 rtl:rotate-180" /> <bdi>{t}</bdi>
                  </p>
                ))}
              </li>
            ))}
          </ol>
        ) : (
          <p className="rounded-2xl border border-dashed border-border/60 bg-card p-5 text-sm leading-relaxed text-muted-foreground">
            الخطة بتظهر بعد ما {name} يحل {MIN_ATTEMPTS} أسئلة على الأقل، وبتتبني على نقط ضعفه.
          </p>
        )}
      </Section>

      {/* (5) what a subscription opens */}
      {!report.is_pro && (
        <Section title="ما اللي هيتفتح بالاشتراك">
          <ul className="space-y-2.5 rounded-2xl border border-border/60 bg-card p-5 text-sm">
            {PRO_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2.5 leading-relaxed">
                <Check className="mt-0.5 size-4 shrink-0 text-emerald-500" strokeWidth={3} />
                {f}
              </li>
            ))}
          </ul>
          {FREE_NOTE && <p className="text-xs text-muted-foreground">{FREE_NOTE}</p>}
        </Section>
      )}

      {/* (6) subscription and payment */}
      <Section title={report.is_pro ? "الاشتراك" : "اشترك دلوقتي"}>
        <Subscribe firstName={firstName} report={report} />
      </Section>

      {/* (7) the teacher (hidden when nothing is filled in site.js) */}
      {hasTeacher && (
        <Section title="عن المدرس">
          <div className="space-y-2 rounded-2xl border border-border/60 bg-card p-5">
            {TEACHER_NAME && <p className="font-semibold">{TEACHER_NAME}</p>}
            {TEACHER_BIO && <p className="text-sm leading-relaxed text-muted-foreground">{TEACHER_BIO}</p>}
            {videoUrl && (
              <a
                href={videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                <Play className="size-4 rtl:rotate-180" /> شوف فيديو تعريفي
              </a>
            )}
          </div>
        </Section>
      )}

      {/* (8) footer */}
      <Footer expiresAt={report.expires_at} />
    </>
  );
}
