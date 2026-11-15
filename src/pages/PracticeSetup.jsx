import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookmarkCheck,
  CalendarDays,
  ClipboardList,
  FileText,
  FlaskConical,
  ListChecks,
  Lock,
  Sparkles,
} from "lucide-react";

import { inputClass } from "../components/AuthLayout";
import UpgradeModal from "../components/UpgradeModal";
import { useAuth } from "../lib/auth";
import { FREE_TRIAL_CHAPTER } from "../lib/plan";
import { configFor, EXAM_MINUTES, YEARS } from "../lib/practice";
import { supabase } from "../lib/supabase";
import { cx } from "../lib/utils";

const PAPER_ICONS = {
  paper_2: ListChecks,
  paper_4: CalendarDays,
  paper_6: FlaskConical,
  paper_1b: FileText,
  paper_2b: ClipboardList,
};

function Segmented({ options, value, onChange, label }) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="inline-flex rounded-full border border-border bg-card p-1"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "rounded-full px-4 py-1.5 text-sm font-medium transition",
            value === o.value
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Classified({ board, isPro, onStart, onLocked }) {
  const papers = configFor(board).papers;
  const [topics, setTopics] = useState(null);
  const [failed, setFailed] = useState(false);
  const [paper, setPaper] = useState("");

  useEffect(() => {
    let cancelled = false;
    setTopics(null);
    setFailed(false);
    supabase
      .from("topics")
      .select("id, code, chapter_number, title")
      .eq("board", board)
      .is("parent_id", null)
      .order("chapter_number")
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setFailed(true);
        else setTopics(data);
      });
    return () => {
      cancelled = true;
    };
  }, [board]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm text-muted-foreground">Paper:</span>
        {[{ value: "", short: "All papers" }, ...papers].map((p) => (
          <button
            key={p.value}
            type="button"
            onClick={() => setPaper(p.value)}
            className={cx(
              "rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
              paper === p.value
                ? "border-primary bg-accent text-accent-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            )}
          >
            {p.short}
          </button>
        ))}
      </div>

      {failed ? (
        <p className="text-sm text-destructive">Couldn't load topics. Please refresh.</p>
      ) : topics === null ? (
        <p className="text-sm text-muted-foreground">Loading topics…</p>
      ) : topics.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          No topics yet for this syllabus. Run <code>supabase/seed.sql</code> in the Supabase SQL Editor.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {topics.map((t) => {
            const locked = !isPro && t.chapter_number !== FREE_TRIAL_CHAPTER;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() =>
                  locked
                    ? onLocked(`Chapter ${t.chapter_number}, ${t.title}, is part of Pasty Pro.`)
                    : onStart({ mode: "classified", topic: t.id, ...(paper ? { paper } : {}) })
                }
                className="group flex items-center gap-4 rounded-2xl border border-border bg-card p-4 text-left shadow-sm transition hover:border-primary hover:shadow-md"
              >
                <span
                  className={cx(
                    "flex size-11 shrink-0 items-center justify-center rounded-xl text-sm font-semibold",
                    locked ? "bg-muted text-muted-foreground" : "bg-accent text-accent-foreground"
                  )}
                >
                  {t.chapter_number}
                </span>
                <span className={cx("flex-1 text-sm font-medium leading-snug", locked && "text-muted-foreground")}>
                  {t.title}
                  {!isPro && !locked && (
                    <span className="ml-2 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      Free trial
                    </span>
                  )}
                </span>
                {locked ? (
                  <Lock className="size-4 shrink-0 text-muted-foreground" />
                ) : (
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PastPapers({ board, exam, onStart }) {
  const { papers, sessions, hasVariants } = configFor(board);
  const [paper, setPaper] = useState(papers[0].value);
  const [year, setYear] = useState(String(YEARS[0]));
  const [session, setSession] = useState("may_jun");
  const [variant, setVariant] = useState("");

  return (
    <div className="max-w-2xl space-y-6">
      <div className={cx("grid gap-3", papers.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
        {papers.map((p) => {
          const Icon = PAPER_ICONS[p.value];
          const selected = paper === p.value;
          return (
            <button
              key={p.value}
              type="button"
              onClick={() => setPaper(p.value)}
              aria-pressed={selected}
              className={cx(
                "flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition",
                selected
                  ? "border-primary bg-accent ring-2 ring-primary/25"
                  : "border-border bg-card hover:border-primary/60"
              )}
            >
              <Icon className={cx("size-5", selected ? "text-primary" : "text-muted-foreground")} />
              <span className="text-sm font-semibold">{p.short}</span>
              <span className="text-xs font-medium text-muted-foreground">{p.name}</span>
            </button>
          );
        })}
      </div>

      <div className={cx("grid gap-4", hasVariants ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
        <div className="space-y-1.5">
          <label htmlFor="pp-year" className="text-sm font-medium">
            Year
          </label>
          <select id="pp-year" value={year} onChange={(e) => setYear(e.target.value)} className={inputClass}>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="pp-session" className="text-sm font-medium">
            Session
          </label>
          <select
            id="pp-session"
            value={session}
            onChange={(e) => setSession(e.target.value)}
            className={inputClass}
          >
            {sessions.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        {hasVariants && (
          <div className="space-y-1.5">
            <label htmlFor="pp-variant" className="text-sm font-medium">
              Variant
            </label>
            <select
              id="pp-variant"
              value={variant}
              onChange={(e) => setVariant(e.target.value)}
              className={inputClass}
            >
              <option value="">All variants</option>
              <option value="1">Variant 1</option>
              <option value="2">Variant 2</option>
              <option value="3">Variant 3</option>
            </select>
          </div>
        )}
      </div>

      {exam && hasVariants && !variant && (
        <p className="text-xs text-muted-foreground">
          Tip: choose one variant so the countdown matches a single paper.
        </p>
      )}

      <button
        type="button"
        onClick={() =>
          onStart({ mode: "past", paper, year, session, ...(hasVariants && variant ? { variant } : {}) })
        }
        className="inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
      >
        Start practice <ArrowRight className="size-4" />
      </button>
    </div>
  );
}

export default function PracticeSetup() {
  const navigate = useNavigate();
  const { board, isPro } = useAuth(); // the student's locked exam board, and whether they are Pro
  const [mode, setMode] = useState("classified");
  const [styleChoice, setStyleChoice] = useState(null); // null = the default for the chosen mode
  const [upgradeReason, setUpgradeReason] = useState(null); // text = modal open

  // Tutor mode is the default for topics, Exam mode for past papers (until the student picks one)
  const style = styleChoice ?? (mode === "past" ? "exam" : "tutor");

  // The board is never put in the link: the session always uses the student's own board.
  function start(extra) {
    const params = new URLSearchParams(
      Object.entries({ ...extra, style }).map(([k, v]) => [k, String(v)])
    );
    navigate(`/practice/session?${params.toString()}`);
  }

  if (!board) {
    return <p className="py-24 text-center text-sm text-muted-foreground">Loading your syllabus…</p>;
  }
  const config = configFor(board);
  const timedPapers = config.papers
    .filter((p) => EXAM_MINUTES[p.value])
    .map((p) => `${p.short}: ${EXAM_MINUTES[p.value]} min`)
    .join(", ");

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Practice</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose how you want to practice Biology today.
          </p>
        </div>
        <span
          title="Your exam board is set when you sign up and can't be changed"
          className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium"
        >
          <Lock className="size-3.5 text-muted-foreground" />
          {config.label}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Practice mode"
          value={mode}
          onChange={(next) => {
            if (next === "past" && !isPro) {
              setUpgradeReason("Past papers are part of Pasty Pro.");
              return;
            }
            setMode(next);
            setStyleChoice(null); // back to that tab's default style
          }}
          options={[
            { value: "classified", label: "Classified (by topic)" },
            { value: "past", label: "Past Papers" },
          ]}
        />
        <Link
          to="/practice/session?mode=bookmarks"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium transition hover:bg-muted"
        >
          <BookmarkCheck className="size-4 text-primary" />
          My bookmarks
        </Link>
      </div>

      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium">Practice style</span>
          <Segmented
            label="Practice style"
            value={style}
            onChange={setStyleChoice}
            options={[
              { value: "tutor", label: "Tutor mode" },
              { value: "exam", label: "Exam mode" },
            ]}
          />
        </div>
        <p className="max-w-3xl text-sm text-muted-foreground">
          {style === "tutor"
            ? "Instant right or wrong feedback. The mark scheme and video explanation unlock as soon as you answer each question."
            : `Nothing is revealed while you work. ${
                timedPapers
                  ? `A countdown runs for past papers (${timedPapers}); other sets use a stopwatch.`
                  : "A stopwatch tracks your time."
              } Your score, corrections and video explanations appear after you submit the paper.`}
        </p>
      </div>

      {!isPro && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-accent px-4 py-3 text-sm">
          <span className="text-accent-foreground">
            <strong>Free plan:</strong> Chapter {FREE_TRIAL_CHAPTER} is open as a trial. Chapters and past
            papers are unlocked with Pro.
          </span>
          <button
            type="button"
            onClick={() => setUpgradeReason("Unlock every chapter and all past papers.")}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
          >
            <Sparkles className="size-4" /> Upgrade to Pro
          </button>
        </div>
      )}

      {mode === "classified" ? (
        <Classified board={board} isPro={isPro} onStart={start} onLocked={setUpgradeReason} />
      ) : (
        <PastPapers board={board} exam={style === "exam"} onStart={start} />
      )}

      <UpgradeModal
        open={upgradeReason !== null}
        onClose={() => setUpgradeReason(null)}
        reason={upgradeReason}
      />
    </div>
  );
}
