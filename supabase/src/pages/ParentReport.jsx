import { Link } from "react-router-dom";
import { ArrowLeft, MessageCircle, Printer } from "lucide-react";

import Card from "../components/Card";
import { chapterLabel, toneFor } from "../lib/analytics";
import { useAuth } from "../lib/auth";
import { boardLabel } from "../lib/practice";
import { buildReport, buildSummaryText, whatsAppUrl } from "../lib/report";
import { useStudentStats } from "../lib/useStudentStats";

function Metric({ label, value }) {
  return (
    <div className="rounded-xl border border-border bg-background p-4">
      <div className="text-2xl font-semibold tracking-tight">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

function ChapterList({ title, items, empty }) {
  return (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {items.map((c) => {
            const tone = toneFor(c.accuracy);
            return (
              <li key={c.topic.id} className="flex items-baseline justify-between gap-3 text-sm">
                <span>{chapterLabel(c.topic)}</span>
                <span className={`shrink-0 font-semibold ${tone.text}`}>{c.accuracy}%</span>
              </li>
            );
          })}
        </ul>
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
        WhatsApp opens with the summary already typed. It goes to the parent number you gave at signup
        ({profile.parent_phone || "none saved"}). Include the country code, for example +20, or WhatsApp
        may not find the chat.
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
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Student", profile.full_name],
              ["School", profile.school || "—"],
              ["Year", profile.school_year || "—"],
              ["Exam board", boardLabel(profile.board) || "—"],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
                <dd className="mt-1 font-semibold">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label={`Overall score${stats.maxMarks ? ` (${stats.marks} / ${stats.maxMarks} marks)` : ""}`} value={stats.accuracy == null ? "—" : `${stats.accuracy}%`} />
            <Metric label="Solved in the last 7 days" value={stats.weekCount} />
            <Metric label="Total questions solved" value={stats.attempts} />
            <Metric label="Day streak" value={stats.streak} />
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
              />
              <ChapterList
                title="Chapters needing work"
                items={report.weakest}
                empty="Nothing urgent. Results are strong."
              />
            </div>
          )}

          <div className="print-exact rounded-xl border border-primary/30 bg-accent p-4">
            <h3 className="text-sm font-semibold text-accent-foreground">Recommended focus</h3>
            <p className="mt-1.5 text-sm leading-relaxed">{report.focus}</p>
          </div>
        </div>

        <footer className="border-t border-border px-6 py-4 text-xs text-muted-foreground sm:px-8">
          Scores are marks earned out of marks available, so longer questions count for more. Generated by Pasty.
        </footer>
      </article>
    </div>
  );
}
