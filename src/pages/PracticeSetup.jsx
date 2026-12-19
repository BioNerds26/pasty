import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookmarkCheck,
  CalendarDays,
  Check,
  ClipboardList,
  FileText,
  FlaskConical,
  ListChecks,
  Lock,
  Shuffle,
  Sparkles,
} from "lucide-react";

import { inputClass } from "../components/AuthLayout";
import Paper6Locked from "../components/Paper6Locked";
import Paper6Types from "../components/Paper6Types";
import TheLab from "../components/TheLab";
import UpgradeModal from "../components/UpgradeModal";
import { useAuth } from "../lib/auth";
import { PRACTICE_STYLE_VIDEO_NOTE } from "../lib/copyClaims";
import { freeNote, useFreeTopics } from "../lib/freeTopics";
import {
  applyPaperFilter,
  applyYearRangeFilter,
  configFor,
  CORE_PAPER_OPTIONS,
  EXAM_MINUTES,
  studentPapersFor,
  visiblePapers,
  YEAR9_CORE_NOTE,
  YEAR_RANGE_OPTIONS,
  YEARS,
} from "../lib/practice";
import { isPaper6, PAPER_6 } from "../lib/questionTypes";
import { SET_SIZES } from "../lib/questionSet";
import { supabase } from "../lib/supabase";
import { studentQuestionFilter } from "../lib/questionGuard";
import { useYear9Scope } from "../lib/useCorePapers";
import { cx } from "../lib/utils";

const PAPER_ICONS = {
  paper_1: ListChecks,
  paper_3: FileText,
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
  const { profile } = useAuth();
  const yearScope = useYear9Scope(profile); // Year 9 Cambridge: Core papers only
  const scope = yearScope.active ? yearScope.allowed : null;
  const papers = scope ? CORE_PAPER_OPTIONS : studentPapersFor(board);
  const [topics, setTopics] = useState(null);
  const [failed, setFailed] = useState(false);
  const [paper, setPaper] = useState("");
  const [yearRange, setYearRange] = useState("recent"); // "recent" = 2023-2026 | "all" = 2015-2026
  const [selected, setSelected] = useState(() => new Set()); // chosen chapter ids
  const [shuffle, setShuffle] = useState(false);
  const [size, setSize] = useState("all");
  const [custom, setCustom] = useState(""); // the student's own number; "" = a preset (or All) is in use
  const [count, setCount] = useState({ state: "idle", n: 0 }); // idle | loading | ok | error

  // Paper 6 is the one paper that is not built chapter by chapter: its questions are grouped by the
  // practical skill being examined instead (src/lib/questionTypes.js). Every other paper, and every
  // other board, keeps the chapter picker below.
  const paper6 = isPaper6(board, paper);
  const paper6Ref = useRef(null);

  // Choosing Paper 6 brings this part of the screen up: the lab card is the first thing in the Paper 6
  // view, and the student must see it without hunting for it under the banner and the style picker.
  // The paper pills stay on screen so the choice they just made is still in sight, and scroll-mt-20
  // keeps all of it clear of the sticky header.
  useEffect(() => {
    if (!paper6) return;
    paper6Ref.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [paper6]);

  useEffect(() => {
    let cancelled = false;
    setTopics(null);
    setFailed(false);
    setSelected(new Set());
    supabase
      .from("topics")
      .select("id, code, chapter_number, title, is_free_topic")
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

  const isLocked = (t) => !isPro && !t.is_free_topic;
  const available = (topics ?? []).filter((t) => !isLocked(t));
  const ids = [...selected].sort((a, b) => a - b);
  const idsKey = ids.join(",");

  // Mixing is the sensible default as soon as there are two or more chapters
  function applySelection(next) {
    if (next.size >= 2 && selected.size < 2) setShuffle(true);
    if (next.size < 2 && selected.size >= 2) setShuffle(false);
    setSelected(next);
  }

  function toggle(t) {
    if (isLocked(t)) return onLocked(`Chapter ${t.chapter_number}, ${t.title}, is part of Pasty Pro.`);
    const next = new Set(selected);
    if (next.has(t.id)) next.delete(t.id);
    else next.add(t.id);
    applySelection(next);
  }

  // Live "N questions available" for the chosen chapters, paper, and year range
  const values = visiblePapers(profile, board, paper); // which paper values this student may count
  const valuesKey = values ? values.join(",") : "all";
  useEffect(() => {
    if (!idsKey) {
      setCount({ state: "idle", n: 0 });
      return;
    }
    if (values && values.length === 0) {
      setCount({ state: "ok", n: 0 }); // nothing visible for this choice
      return;
    }
    let cancelled = false;
    setCount((c) => ({ ...c, state: "loading" }));
    let q = supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("board", board)
      .eq("is_published", true)
      .in("topic_id", idsKey.split(",").map(Number));
    q = studentQuestionFilter(q);
    q = applyPaperFilter(q, values);
    q = applyYearRangeFilter(q, yearRange);
    q.then(({ count: n, error }) => {
      if (cancelled) return;
      setCount(error ? { state: "error", n: 0 } : { state: "ok", n: n ?? 0 });
    });
    return () => {
      cancelled = true;
    };
    // values is derived from profile, board and paper, so valuesKey stands in for it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, idsKey, paper, valuesKey, yearRange]);

  function pickSize(value) {
    setSize(value);
    setCustom("");
  }

  // Digits only, no leading zeros; an empty box goes back to "All"
  function onCustomChange(e) {
    const digits = e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 4);
    setCustom(digits);
    setSize(digits || "all");
  }

  // Never ask for more questions than the chosen chapters have
  function onCustomBlur() {
    if (custom && count.state === "ok" && count.n > 0 && Number(custom) > count.n) {
      setCustom(String(count.n));
      setSize(String(count.n));
    }
  }

  const limit = size === "all" ? null : Number(size);
  const willPlay = count.state === "ok" ? (limit ? Math.min(limit, count.n) : count.n) : null;
  const canStart = selected.size > 0 && count.state !== "loading" && !(count.state === "ok" && count.n === 0);

  const countBadge =
    selected.size === 0
      ? null
      : count.state === "loading"
        ? "Counting questions…"
        : count.state === "error"
          ? "Couldn't count questions"
          : `${count.n} question${count.n === 1 ? "" : "s"} available`;

  return (
    <div ref={paper6Ref} className="scroll-mt-20 space-y-5">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm text-muted-foreground">Paper:</span>
          {[{ value: "", short: scope ? "All Core papers" : "All papers" }, ...papers].map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => setPaper(p.value)}
              className={cx(
                "min-h-10 rounded-full border px-4 py-1.5 text-sm font-medium transition",
                paper === p.value
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              {p.short}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm text-muted-foreground">Years:</span>
          {YEAR_RANGE_OPTIONS.map((yr) => (
            <button
              key={yr.value}
              type="button"
              dir="auto"
              onClick={() => setYearRange(yr.value)}
              className={cx(
                "min-h-10 rounded-full border px-4 py-1.5 text-sm font-medium transition",
                yearRange === yr.value
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              {yr.label}
            </button>
          ))}
        </div>
      </div>

      {paper6 ? (
        isPro ? (
          <div className="space-y-6">
            {/* The lab opens the Paper 6 view: Paper 6 is the practical paper, so the bench belongs at
                the top of it and nowhere else. A student who has not chosen Paper 6 never sees the
                card, and it still draws itself only when a lab's own switch says this visitor may
                open it, and draws nothing at all when neither can. */}
            <TheLab />
            <Paper6Types
              board={board}
              yearRange={yearRange}
              onStart={(type) =>
                onStart({
                  mode: "classified",
                  paper: PAPER_6,
                  types: type,
                  years: yearRange,
                  shuffle: 0,
                  limit: "all",
                })
              }
            />
          </div>
        ) : (
          // A free student cannot read these rows, so twelve cards would be twelve counts about a
          // slice. One panel instead: it says the skills are in testing and what the student will
          // practise, and it promises nothing. No lab card inside it, and no way in.
          <Paper6Locked />
        )
      ) : failed ? (
        <p className="text-sm text-destructive">Couldn't load topics. Please refresh.</p>
      ) : topics === null ? (
        <p className="text-sm text-muted-foreground">Loading topics…</p>
      ) : topics.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          No chapters for this syllabus yet.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p aria-live="polite" className="text-sm font-semibold">
              {selected.size === 0
                ? "No chapters selected"
                : `${selected.size} chapter${selected.size === 1 ? "" : "s"} selected`}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => applySelection(new Set(available.map((t) => t.id)))}
                className="inline-flex h-10 items-center rounded-full border border-border bg-card px-4 text-sm font-medium transition hover:border-primary hover:text-primary"
              >
                Select All Available
              </button>
              <button
                type="button"
                onClick={() => applySelection(new Set())}
                disabled={selected.size === 0}
                className="inline-flex h-10 items-center rounded-full border border-border bg-card px-4 text-sm font-medium text-muted-foreground transition hover:text-foreground disabled:opacity-50"
              >
                Clear Selection
              </button>
            </div>
          </div>

          <div role="group" aria-label="Chapters" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {topics.map((t) => {
              const locked = isLocked(t);
              const on = selected.has(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => toggle(t)}
                  className={cx(
                    "flex min-h-16 items-center gap-3 rounded-2xl border p-3.5 text-left shadow-sm transition active:scale-[0.99]",
                    on
                      ? "border-primary bg-accent ring-2 ring-primary/25"
                      : "border-border/60 bg-card hover:border-foreground/25"
                  )}
                >
                  <span
                    className={cx(
                      "flex size-11 shrink-0 items-center justify-center rounded-xl text-sm font-semibold",
                      on
                        ? "bg-primary text-primary-foreground"
                        : locked
                          ? "bg-muted text-muted-foreground"
                          : "bg-accent text-accent-foreground"
                    )}
                  >
                    {t.chapter_number}
                  </span>
                  <span className={cx("min-w-0 flex-1 break-words text-sm font-medium leading-snug", locked && "text-muted-foreground")}>
                    {t.title}
                    {!isPro && t.is_free_topic && (
                      <span className="ml-2 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        Free trial
                      </span>
                    )}
                  </span>
                  {locked ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-muted px-2 py-1 text-[11px] font-semibold text-muted-foreground">
                      <Lock className="size-3" /> Pro
                    </span>
                  ) : (
                    <span
                      aria-hidden="true"
                      className={cx(
                        "flex size-6 shrink-0 items-center justify-center rounded-md border-2 transition",
                        on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"
                      )}
                    >
                      {on && <Check className="size-4" strokeWidth={3} />}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* set builder: mix, size, start */}
          <div className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Shuffle className="size-4 text-primary" /> Shuffle questions
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Mix questions from different chapters in a random order.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={shuffle}
                aria-label="Shuffle questions"
                onClick={() => setShuffle((v) => !v)}
                className={cx(
                  "relative h-8 w-14 shrink-0 rounded-full transition",
                  shuffle ? "bg-primary" : "bg-muted ring-1 ring-border"
                )}
              >
                <span
                  className={cx(
                    "absolute top-1 size-6 rounded-full bg-white shadow transition-all",
                    shuffle ? "left-7" : "left-1"
                  )}
                />
              </button>
            </div>

            <div>
              <div id="set-size-label" className="text-sm font-semibold">
                Questions per session
              </div>
              <div role="radiogroup" aria-labelledby="set-size-label" className="mt-2 flex flex-wrap gap-2">
                {SET_SIZES.map((n) => {
                  const value = String(n);
                  const active = size === value && !custom;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => pickSize(value)}
                      className={cx(
                        "h-11 min-w-16 rounded-full border px-5 text-sm font-semibold transition",
                        active
                          ? "border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/30"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {n === "all" ? "All" : n}
                    </button>
                  );
                })}
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={custom}
                  onChange={onCustomChange}
                  onBlur={onCustomBlur}
                  placeholder="Custom"
                  aria-label="Custom number of questions"
                  className={cx(
                    "h-11 w-28 rounded-full border bg-background px-4 text-center text-sm font-semibold outline-none transition placeholder:font-medium placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/25",
                    custom ? "border-primary ring-2 ring-primary/25" : "border-border"
                  )}
                />
              </div>
              {custom && count.state === "ok" && count.n > 0 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {Number(custom) > count.n
                    ? `Only ${count.n} available, so you'll get ${count.n}.`
                    : `Up to ${count.n} available for your chapters.`}
                </p>
              )}
            </div>
          </div>

          {/* stays in reach of the thumb on phones */}
          <div className="sticky bottom-[calc(var(--bottom-nav-h)+0.75rem)] z-10 flex flex-wrap items-center gap-3 rounded-2xl border border-border/60 bg-card p-3 shadow-md sm:static sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none">
            <button
              type="button"
              disabled={!canStart}
              onClick={() =>
                onStart({
                  mode: "classified",
                  topics: ids.join(","),
                  shuffle: shuffle ? 1 : 0,
                  limit: size,
                  years: yearRange,
                  ...(paper ? { paper } : {}),
                })
              }
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none sm:px-6"
            >
              Start Practice <ArrowRight className="size-4 shrink-0" />
            </button>
            <span
              aria-live="polite"
              className={cx(
                "rounded-full px-3.5 py-1.5 text-sm font-medium",
                count.state === "ok" && count.n === 0
                  ? "bg-red-500/15 text-red-700 dark:text-red-300"
                  : "bg-accent text-accent-foreground",
                !countBadge && "hidden"
              )}
            >
              {count.state === "ok" && count.n === 0 ? "No questions match yet" : countBadge}
            </span>
            {selected.size === 0 && (
              <span className="text-sm text-muted-foreground">Choose at least one chapter to start.</span>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function PastPapers({ board, exam, onStart, scope = null }) {
  const config = configFor(board);
  const { sessions, hasVariants } = config;
  const papers = scope ?? studentPapersFor(board); // Year 9 Core mode: Paper 1 and Paper 3 only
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
                {s.retired ? `${s.label} (retired)` : s.label}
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

      {sessions.find((s) => s.value === session)?.retired && (
        <p className="-mt-2 text-xs text-muted-foreground">
          {sessions.find((s) => s.value === session).retiredNote}
        </p>
      )}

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
  const { board, isPro, profile } = useAuth(); // the student's locked exam board, and whether they are Pro
  const yearScope = useYear9Scope(profile); // Year 9 Cambridge: Core papers only
  const scope = yearScope.active ? yearScope.allowed : null;
  const freeTopics = useFreeTopics(board); // which chapters are free (for the wording only)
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
  const timedPapers = (scope ? CORE_PAPER_OPTIONS : studentPapersFor(board))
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
            ? PRACTICE_STYLE_VIDEO_NOTE
            : `Nothing is revealed while you work. ${
                timedPapers
                  ? `A countdown runs for past papers (${timedPapers}); other sets use a stopwatch.`
                  : "A stopwatch tracks your time."
              } Your score, corrections and video explanations appear after you submit the paper.`}
        </p>
      </div>

      {!isPro && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card px-5 py-3.5 text-sm">
          <span className="text-muted-foreground">
            <strong className="font-semibold text-foreground">Free plan:</strong> {freeNote(freeTopics, "open as a trial")} Chapters and past
            papers are unlocked with Pro.
          </span>
          <button
            type="button"
            onClick={() => setUpgradeReason("Unlock every chapter and all past papers.")}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border/60 bg-transparent px-4 text-sm font-semibold transition hover:bg-muted"
          >
            <Sparkles className="size-4 text-primary" /> Upgrade to Pro
          </button>
        </div>
      )}

      {scope && (
        <p className="rounded-xl border border-border bg-accent/40 px-4 py-2.5 text-sm text-accent-foreground">
          {YEAR9_CORE_NOTE}
        </p>
      )}

      {mode === "classified" ? (
        <Classified board={board} isPro={isPro} onStart={start} onLocked={setUpgradeReason} />
      ) : (
        <PastPapers
          board={board}
          exam={style === "exam"}
          onStart={start}
          scope={scope ? CORE_PAPER_OPTIONS : null}
        />
      )}

      <UpgradeModal
        open={upgradeReason !== null}
        onClose={() => setUpgradeReason(null)}
        reason={upgradeReason}
      />
    </div>
  );
}