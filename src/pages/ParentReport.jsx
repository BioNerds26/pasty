import { Link } from "react-router-dom";
import { ArrowLeft, Flame, Lightbulb, ListChecks, MessageCircle, Printer, Target } from "lucide-react";

import Card from "../components/Card";
import { chapterLabel } from "../lib/analytics";
import { useAuth } from "../lib/auth";
import { PARENT_VIDEO_NOTE } from "../lib/copyClaims";
import { boardLabel } from "../lib/practice";
import { SUPPORT_TITLE, buildReport, buildSummaryText, buildSupportTip, cleanMeta, scoreStatus, whatsAppUrl } from "../lib/report";
import { useStudentStats } from "../lib/useStudentStats";

// Summary card, activity first. tone: "gold" (streak), "blue" (questions), "calm" (score)
const CARD_TONES = {
  gold: "border-amber-500/30 bg-amber-500/10",
  blue: "border-primary/25 bg-accent",
  calm: "border-border bg-background",
};

function Metric({ label, value, sub, icon: Icon, tone = "calm", iconClass = "text-primary" }) {
  return (
    <div className={`print-exact rounded-xl border p-4 ${CARD_TONES[tone]}`}>
      <div className="flex items-center gap-2">
        {Icon && <Icon className={`size-5 shrink-0 ${iconClass}`} aria-hidden="true" />}
        <div className="text-2xl font-semibold tracking-tight">{value}</div>
      </div>
      <div className="mt-1 text-xs font-medium text-muted-foreground">{label}</div>
      {sub && <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

// Calm colours only: strengths are green, chapters needing work are amber. Never red, whatever the percentage.
const LIST_TONES = {
  strong: "text-emerald-600 dark:text-emerald-400",
  work: "text-amber-600 dark:text-amber-400",
};

function ChapterList({ title, items, empty, tone, note }) {
  return (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <>
          <ul className="mt-2 space-y-2">
            {items.map((c) => (
              <li key={c.topic.id} className="flex items-baseline justify-between gap-3 text-sm">
                <span>{chapterLabel(c.topic)}</span>
                <span className={`shrink-0 font-semibold ${LIST_TONES[tone]}`}>{c.accuracy}%</span>
              </li>
            ))}
          </ul>
          {note && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{note}</p>}
        </>
      )}
    </div>
  );
}

export default function ParentReport() {
  const { profile, profileLoading } = useAuth();
  const { loading, error, data } = useStudentStats();

  if (profileLoading || loading) {
    return <p className="py-24 text-center text-sm text-muted-foreground">Preparing the report…</p>;
  }
  if (!profile || error || !data) {
    return (
      <Card className="mx-auto max-w-md text-center text-sm text-muted-foreground">
        We couldn't prepare the report. Please refresh the page.
      </Card>
    );
  }

  const { stats } = data;
  const report = buildReport(stats);
  const whatsapp = whatsAppUrl(profile.parent_phone, buildSummaryText(profile, stats, report));
  const today = new Date().toLocaleDateString(undefined, { dateStyle: "long" });
  const status = scoreStatus(stats.accuracy);
  const school = cleanMeta(profile.school, { needsLetter: true });
  const year = cleanMeta(profile.school_year);
  // Only meaningful details are shown: empty, null, "Other" and placeholder text are left out
  const meta = [
    ["Student", profile.full_name],
    school && ["School", school],
    year && ["Year", year],
    ["Exam board", boardLabel(profile.board)],
  ].filter((row) => row && row[1]);
  // The tip is chosen from activity only, like the PDF and the weekly message: the other numbers have
  // their own cards above and a tip built on them would be describing a figure nobody checked.
  const tip = buildSupportTip({ weekCount: stats.weekCount });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Buttons are hidden when printing */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Back to dashboard
        </Link>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-medium transition hover:bg-muted"
          >
            <Printer className="size-4" /> Print / Save PDF
          </button>
          {whatsapp ? (
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-emerald-600 px-5 text-sm font-medium text-white shadow-sm transition hover:bg-emerald-700"
            >
              <MessageCircle className="size-4" /> Send summary via WhatsApp
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex h-10 items-center gap-2 rounded-full bg-muted px-5 text-sm font-medium text-muted-foreground opacity-70"
            >
              <MessageCircle className="size-4" /> No parent number saved
            </button>
          )}
        </div>
      </div>

      <p className="text-xs text-muted-foreground print:hidden">
        {profile.parent_phone ? (
          <>
            WhatsApp opens with the summary already typed. It goes to the parent number you gave at signup (
            <span dir="ltr">{profile.parent_phone}</span>). Include the country code, for example +20, or
            WhatsApp may not find the chat.
          </>
        ) : (
          <>
            There is no parent number saved yet, so there is no chat to open. Add one in{" "}
            <Link to="/profile">your profile</Link> and the button works from then on.
          </>
        )}
      </p>

      {/* ---------- The report ---------- */}
      <article className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm print:rounded-none print:border-0 print:shadow-none">
        <header className="print-exact bg-brand-navy px-6 py-6 text-white sm:px-8">
          <p className="text-xs font-medium uppercase tracking-widest text-white/70">
            Pasty · {boardLabel(profile.board)} Biology
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Student progress report</h1>
          <p className="mt-1 text-sm text-white/70">Prepared on {today}</p>
        </header>

        <div className="space-y-8 px-6 py-7 sm:px-8">
          <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {meta.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
                <dd className="mt-1 break-words font-semibold">{value}</dd>
              </div>
            ))}
          </dl>

          {/* Streak, then questions, then the score with a reassuring label */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Metric
              tone="gold"
              icon={Flame}
              iconClass="text-amber-500"
              label="Day streak"
              value={stats.streak}
              sub={stats.streak > 0 ? "Practising day after day" : "A new streak starts with one question"}
            />
            <Metric
              tone="blue"
              icon={ListChecks}
              label="Questions solved"
              value={stats.attempts}
              sub={`${stats.weekCount} in the last 7 days`}
            />
            <div className="col-span-2 sm:col-span-1">
              <Metric
                icon={Target}
                label={`Overall score${stats.maxMarks ? ` (${stats.marks} / ${stats.maxMarks} marks)` : ""}`}
                value={stats.accuracy == null ? "—" : `${stats.accuracy}%`}
                sub={status ? status.en : "Starts with the first answers"}
              />
            </div>
          </div>

          {stats.attempts === 0 ? (
            <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
              No questions have been answered yet. Once practice starts, this report will show strengths,
              weak chapters and a recommended focus.
            </p>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2">
              <ChapterList
                title="Strongest chapters"
                items={report.strongest}
                empty="Not enough answers yet."
                tone="strong"
              />
              <ChapterList
                title="Chapters needing work"
                items={report.weakest}
                empty={report.enoughEvidence ? "Nothing urgent. Results are strong." : "Not enough answers yet to say."}
                tone="work"
                note={PARENT_VIDEO_NOTE}
              />
            </div>
          )}

          <div className="print-exact rounded-xl border border-primary/30 bg-accent p-4">
            <h3 className="text-sm font-semibold text-accent-foreground">Recommended focus</h3>
            <p className="mt-1.5 text-sm leading-relaxed">{report.focus}</p>
          </div>

          {/* Weekly parent tip, in Arabic (right to left) */}
          <div
            dir="rtl"
            lang="ar"
            className="print-exact rounded-xl border border-amber-500/30 bg-amber-500/10 p-4"
          >
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Lightbulb className="size-4 shrink-0 text-amber-500" aria-hidden="true" />
              {SUPPORT_TITLE} 💡
            </h3>
            <div className="mt-2 space-y-2 text-sm leading-relaxed">
              {tip.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <div className="mt-3 rounded-lg border border-amber-500/30 bg-background/70 p-3">
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">جملة تقدر تقولها:</p>
              <p className="mt-1 text-sm font-medium leading-relaxed">«{tip.phrase}»</p>
            </div>
          </div>
        </div>

        <footer className="border-t border-border px-6 py-4 text-xs text-muted-foreground sm:px-8">
          Scores are marks earned out of marks available, so longer questions count for more. Generated by Pasty.
        </footer>
      </article>
    </div>
  );
}
