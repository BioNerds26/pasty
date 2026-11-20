import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, LoaderCircle, Sparkles, TriangleAlert } from "lucide-react";

import { useAuth } from "../lib/auth";
import { pointsOf } from "../lib/markScheme";
import { supabase } from "../lib/supabase";
import { useUpgrade } from "../lib/upgrade";
import { cx } from "../lib/utils";

/*
  AI Examiner (Stage 12): advice only.
  Sits directly under the written-answer box in QuestionCard. It never has its own answer box:
  it receives the text the student already typed. Results live ONLY in memory (module-level map below),
  never in localStorage / sessionStorage / the database, and never touch user_answers, stats or reports.

  Shows nothing when: guest, not Tutor mode, not a written question, no text mark scheme,
  the student has not typed 10 characters yet, or the owner's audience setting does not include this user.
*/

const MIN_CHARS = 10;

/* ------------------------------ friendly messages (Arabic first) ------------------------------ */

export const ERROR_TEXT = {
  user_limit: { ar: "خلصت تصحيحاتك النهاردة. ارجع بكرة.", en: "You've used today's AI gradings. Come back tomorrow." },
  question_limit: { ar: "صحّحت السؤال ده كذا مرة النهاردة. جرّب سؤال تاني أو ارجع بكرة.", en: "You've graded this question several times today." },
  global_limit: { ar: "الخدمة وصلت للحد الأقصى النهاردة. جرّب بكرة.", en: "The service reached today's limit. Try tomorrow." },
  rate_limited: { ar: "الخدمة مشغولة. جرّب كمان دقيقة. (مش هتتحسب عليك)", en: "The service is busy. Try again in a minute. (Not counted.)" },
  upstream_error: { ar: "حصلت مشكلة مؤقتة. جرّب كمان دقيقة. (مش هتتحسب عليك)", en: "A temporary problem happened. Try again in a minute. (Not counted.)" },
  model_unavailable: { ar: "الخدمة مش متاحة مؤقتاً. جرّب بعدين. (مش هتتحسب عليك)", en: "The service is temporarily unavailable. (Not counted.)" },
  not_configured: { ar: "الخدمة لسه مش متظبطة.", en: "The service is not set up yet." },
  too_long: { ar: "الإجابة أطول من الحد المسموح. اختصرها وجرّب تاني.", en: "The answer is longer than the allowed limit. Shorten it and try again." },
  too_short: { ar: "اكتب إجابتك الأول (10 حروف على الأقل).", en: "Write your answer first (at least 10 characters)." },
  off: { ar: "التصحيح بالذكاء الاصطناعي مقفول دلوقتي.", en: "AI grading is switched off right now." },
  not_allowed: { ar: "التصحيح بالذكاء الاصطناعي مش متاح لك دلوقتي.", en: "AI grading is not available to you right now." },
  not_eligible: { ar: "التصحيح ده للأسئلة المقالية بس.", en: "AI grading is for written questions only." },
  no_mark_scheme: { ar: "السؤال ده مفيهوش مارك سكيم مكتوب، فمش هينفع نصححه.", en: "This question has no written mark scheme, so it can't be graded." },
  has_image: { ar: "الأسئلة اللي فيها صور لسه مش مدعومة.", en: "Questions with images are not supported yet." },
  unauthorized: { ar: "سجّل دخول الأول وجرّب تاني.", en: "Please log in and try again." },
  network: { ar: "مفيش اتصال بالإنترنت. اتأكد وجرّب تاني. (مش هتتحسب عليك)", en: "No connection. Check it and try again. (Not counted.)" },
  server_error: { ar: "حصلت مشكلة. جرّب تاني. (مش هتتحسب عليك)", en: "Something went wrong. Try again. (Not counted.)" },
};

export function errorText(res) {
  return ERROR_TEXT[res?.code] ?? (res?.message_ar ? { ar: res.message_ar, en: res.message_en ?? "" } : ERROR_TEXT.server_error);
}

/* ------------------------------ calling the Edge Function ------------------------------ */

// Always resolves to a plain object: { ok:true, ... } or { ok:false, code, ... }. Never throws.
export async function invokeGrader(body) {
  try {
    const { data, error } = await supabase.functions.invoke("grade-answer", { body });
    if (error) {
      let payload = null;
      try {
        payload = await error.context?.json?.();
      } catch {
        payload = null;
      }
      if (payload && typeof payload === "object" && payload.code) return { ...payload, ok: false };
      return { ok: false, code: error.name === "FunctionsFetchError" ? "network" : "server_error" };
    }
    return data && typeof data === "object" ? data : { ok: false, code: "server_error" };
  } catch {
    return { ok: false, code: "network" };
  }
}

/* ------------------------------ small helpers ------------------------------ */

// Does the question have a mark scheme the model can read? Same rule as the Edge Function:
// numbered points when present, otherwise the plain text. A scheme made only of pictures does not count.
export function hasTextScheme(question) {
  return pointsOf(question).length > 0 || (typeof question?.mark_scheme === "string" && question.mark_scheme.trim() !== "");
}

// A short fingerprint of the typed answer (not a secret, just a cache key)
function hashText(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return `${(h >>> 0).toString(36)}:${text.length}`;
}

// Results kept only while the page is open, so moving between questions does not lose one
// (and does not tempt the student to spend quota again). Never saved anywhere.
const RESULTS = new Map(); // `${questionId}:${hash(answer)}` -> result
function rememberResult(key, result) {
  RESULTS.set(key, result);
  if (RESULTS.size > 200) RESULTS.delete(RESULTS.keys().next().value);
}

// "May I show the button, and how many are left?" asked once per minute at most, shared by every question
const statusCache = { userId: null, at: 0, value: null, promise: null };
function getStatus(userId) {
  const sameUser = statusCache.userId === userId;
  if (sameUser && statusCache.value && Date.now() - statusCache.at < 60000) return Promise.resolve(statusCache.value);
  if (sameUser && statusCache.promise) return statusCache.promise;
  statusCache.userId = userId;
  statusCache.value = null;
  statusCache.promise = supabase.rpc("ai_grading_status").then(
    ({ data, error }) => {
      statusCache.promise = null;
      if (error || !data || typeof data !== "object") return { visible: false }; // not cached: asked again next time
      statusCache.value = data;
      statusCache.at = Date.now();
      return data;
    },
    () => {
      statusCache.promise = null;
      return { visible: false };
    }
  );
  return statusCache.promise;
}
function patchStatus(userId, patch) {
  if (statusCache.userId === userId && statusCache.value) statusCache.value = { ...statusCache.value, ...patch };
}

// Split the student's answer into plain and highlighted pieces. Case-insensitive, first match of each
// evidence phrase, overlaps merged. Pieces are rendered as React text, so nothing is ever treated as HTML.
export function highlightSegments(text, evidences) {
  const source = String(text ?? "");
  const lower = source.toLowerCase();
  if (lower.length !== source.length) return [{ text: source, hit: false }]; // rare letters change length: skip highlighting
  const ranges = [];
  for (const ev of evidences ?? []) {
    const e = String(ev ?? "").trim().toLowerCase();
    if (e.length < 2) continue;
    const at = lower.indexOf(e);
    if (at >= 0) ranges.push([at, at + e.length]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([...r]);
  }
  const out = [];
  let pos = 0;
  for (const [s, e] of merged) {
    if (s > pos) out.push({ text: source.slice(pos, s), hit: false });
    out.push({ text: source.slice(s, e), hit: true });
    pos = e;
  }
  if (pos < source.length) out.push({ text: source.slice(pos), hit: false });
  return out.length ? out : [{ text: source, hit: false }];
}

/* ------------------------------ the result view (also used by the admin "Try it" panel) ------------------------------ */

function Heading({ ar, en }) {
  return (
    <h4 className="flex items-baseline gap-2 text-sm font-semibold">
      {ar} <span dir="ltr" className="text-xs font-normal text-muted-foreground">{en}</span>
    </h4>
  );
}

export function GradeResult({ result, answer }) {
  const matched = Array.isArray(result?.matched_points) ? result.matched_points : [];
  const missing = Array.isArray(result?.missing_points) ? result.missing_points : [];
  const max = Number(result?.max_marks) || 0;
  const awarded = Number(result?.awarded_marks) || 0;
  const needsCheck = result?.confidence === "low" || result?.needs_human_review === true;
  const segments = useMemo(
    () => highlightSegments(answer, matched.map((m) => m.evidence)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [answer, result]
  );
  const tone =
    max > 0 && awarded >= max
      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
      : awarded > 0
        ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
        : "border-border/60 bg-muted text-foreground";

  return (
    <div className="min-w-0 space-y-5" aria-live="polite">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <span className={cx("inline-flex items-center rounded-full border px-4 py-1.5 text-lg font-bold", tone)}>
          <span dir="ltr">
            {awarded} / {max}
          </span>
        </span>
        <span className="text-sm text-muted-foreground">درجتك المتوقعة</span>
      </div>

      {needsCheck && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <div className="min-w-0">
            <p>مش متأكدين تمام من التقييم ده. قارن إجابتك بالمارك سكيم الرسمي بنفسك.</p>
            <p dir="ltr" className="mt-0.5 text-xs opacity-80">Not fully sure about this one. Compare your answer with the official mark scheme.</p>
          </div>
        </div>
      )}

      <div className="space-y-2">
        <Heading ar="نقاط جبتها" en="Points you earned" />
        {matched.length === 0 ? (
          <p className="text-sm text-muted-foreground">مفيش نقاط اتحسبت.</p>
        ) : (
          <ul className="space-y-2">
            {matched.map((m, i) => (
              <li key={i} className="flex min-w-0 items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm">
                <Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" strokeWidth={3} />
                <div className="min-w-0">
                  <p dir="auto" className="break-words font-medium">{m.point}</p>
                  {m.evidence && (
                    <p dir="auto" className="mt-0.5 break-words text-xs text-muted-foreground">
                      “{m.evidence}”
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {missing.length > 0 && (
        <div className="space-y-2">
          <Heading ar="نقاط ناقصة" en="Missing points" />
          <ul className="space-y-2">
            {missing.map((m, i) => (
              <li key={i} className="min-w-0 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
                <p dir="auto" className="break-words font-medium text-amber-900 dark:text-amber-100">{m.point}</p>
                {Array.isArray(m.keywords) && m.keywords.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-amber-800/80 dark:text-amber-200/80">الكلمات المنوّرة:</span>
                    {m.keywords.map((k, j) => (
                      <span
                        key={j}
                        dir="auto"
                        className="rounded-full bg-amber-500/25 px-2.5 py-0.5 text-xs font-semibold text-amber-900 dark:text-amber-100"
                      >
                        {k}
                      </span>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-2">
        <Heading ar="إجابتك" en="Your answer" />
        <p dir="auto" className="whitespace-pre-wrap break-words rounded-xl border border-border/60 bg-background p-3 text-sm leading-relaxed">
          {segments.map((s, i) =>
            s.hit ? (
              <mark key={i} className="rounded bg-emerald-500/25 px-0.5 text-foreground">
                {s.text}
              </mark>
            ) : (
              <span key={i}>{s.text}</span>
            )
          )}
        </p>
      </div>

      {(result?.advice_ar || result?.advice_en) && (
        <div className="space-y-1 rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm">
          {result.advice_ar && <p className="leading-relaxed">{result.advice_ar}</p>}
          {result.advice_en && (
            <p dir="ltr" className="text-start text-xs text-muted-foreground">
              {result.advice_en}
            </p>
          )}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        تقييم استرشادي مش رسمي · <span dir="ltr">Guidance only, not official</span>
      </p>
    </div>
  );
}

/* ------------------------------ the box under the answer ------------------------------ */

function Notice({ children }) {
  return (
    <p dir="rtl" lang="ar" className="rounded-xl border border-dashed border-border/60 bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
      {children}
    </p>
  );
}

function Panel({ question, answer }) {
  const { user } = useAuth();
  const { openUpgrade } = useUpgrade();
  const [status, setStatus] = useState(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [, redraw] = useState(0);

  const text = String(answer ?? "").trim();
  const key = `${question.id}:${hashText(text)}`;
  const result = RESULTS.get(key) ?? null;
  const hasImage = Array.isArray(question.stem_image_urls) && question.stem_image_urls.length > 0;

  useEffect(() => {
    let off = false;
    getStatus(user?.id).then((s) => !off && setStatus(s));
    return () => {
      off = true;
    };
  }, [user?.id]);

  if (!status?.visible) return null; // the owner has not opened it for this user: nothing at all
  if (hasImage) return <Notice>التصحيح بالذكاء الاصطناعي مش متاح للأسئلة اللي فيها صور لسه.</Notice>;
  if (text.length < MIN_CHARS && !result) return null;

  const limit = status.daily_limit ?? null; // null = admin, no daily limit
  const used = status.used_today ?? 0;
  const remaining = limit === null ? null : Math.max(0, limit - used);
  const max = status.max_answer_chars ?? 1500;
  const over = text.length > max;
  const expanded = open || Boolean(result);
  const canUpgrade = status.tier === "free" && (remaining === 0 || error?.code === "user_limit");

  async function grade() {
    if (busy || over || remaining === 0) return;
    setBusy(true);
    setError(null);
    const res = await invokeGrader({ question_id: question.id, answer: text });
    setBusy(false);
    if (typeof res.used_today === "number") {
      patchStatus(user?.id, { used_today: res.used_today });
      setStatus((s) => ({ ...s, used_today: res.used_today }));
    }
    if (res.ok && res.result) {
      rememberResult(key, res.result);
      redraw((n) => n + 1);
    } else {
      setError({ code: res.code, ...errorText(res) });
    }
  }

  return (
    <section dir="rtl" lang="ar" className="min-w-0 rounded-xl border border-border/60 bg-card">
      {!expanded ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded="false"
          className="flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-start text-sm font-medium transition hover:bg-muted"
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            <Sparkles className="size-4 shrink-0 text-primary" />
            <span className="min-w-0">صحّحلي إجابتي بالذكاء الاصطناعي</span>
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
        </button>
      ) : (
        <div className="min-w-0 space-y-4 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="size-4 text-primary" /> التصحيح بالذكاء الاصطناعي
          </div>

          {result ? (
            <>
              <GradeResult result={result} answer={text} />
              <p className="text-xs text-muted-foreground">
                لو عدّلت إجابتك تقدر تصحّحها تاني. التصحيح الرسمي هو المارك سكيم، واللي بتديه لنفسك بيفضل زي ما هو.
              </p>
            </>
          ) : (
            <>
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5 text-xs text-muted-foreground">
                  <p dir="ltr" className={cx("text-start", over && "font-semibold text-destructive")}>
                    {text.length} / {max}
                  </p>
                  <p>{remaining === null ? "أدمن: من غير حد يومي" : `متبقي لك ${remaining} من ${limit} النهاردة`}</p>
                </div>
                <button
                  type="button"
                  onClick={grade}
                  disabled={busy || over || remaining === 0}
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                  {busy ? "بنصحّح…" : "صحّح إجابتي"}
                </button>
              </div>

              {over && (
                <p role="alert" className="text-xs text-destructive">
                  {ERROR_TEXT.too_long.ar}
                </p>
              )}

              {busy && (
                <div className="space-y-2" aria-hidden="true">
                  <div className="h-8 w-28 animate-pulse rounded-full bg-muted" />
                  <div className="h-14 animate-pulse rounded-xl bg-muted" />
                  <div className="h-14 animate-pulse rounded-xl bg-muted" />
                </div>
              )}

              {(error || remaining === 0) && !busy && (
                <div role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">
                  <p>{error ? error.ar : ERROR_TEXT.user_limit.ar}</p>
                  <p dir="ltr" className="mt-0.5 text-start text-xs opacity-80">
                    {error ? error.en : ERROR_TEXT.user_limit.en}
                  </p>
                  {canUpgrade && (
                    <button
                      type="button"
                      onClick={() => openUpgrade("عايز تصحّح أكتر؟ Pasty Pro بيدّيك تصحيحات أكتر كل يوم")}
                      className="mt-2 text-xs font-medium underline underline-offset-4"
                    >
                      تعرف أكتر عن Pasty Pro
                    </button>
                  )}
                </div>
              )}
            </>
          )}

          <div className="space-y-0.5 border-t border-border/60 pt-3 text-xs leading-relaxed text-muted-foreground">
            <p>الإجابة بتتبعت لخدمة ذكاء اصطناعي (Google Gemini) للتصحيح. ما تكتبش بياناتك الشخصية. التقييم استرشادي مش رسمي.</p>
            <p dir="ltr" className="text-start">
              Your answer is sent to an AI service (Google Gemini) for grading. Don't write personal details. The result is guidance only, not official.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

export default function AiGraderBox({ question, mode, guest = false, answer = "" }) {
  const eligible =
    !guest && mode === "tutor" && question?.format === "written" && question?.id && hasTextScheme(question);
  if (!eligible) return null;
  return <Panel key={question.id} question={question} answer={answer} />;
}
