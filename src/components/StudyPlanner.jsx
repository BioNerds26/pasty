import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarCheck2, CalendarClock, Check, ChevronDown, ChevronRight, ChevronUp, Clock, GraduationCap, Plus, Settings2, Sparkles, Trash2 } from "lucide-react";

import Card from "./Card";
import Modal from "./Modal";
import Toast, { useToast } from "./Toast";
import { useAuth } from "../lib/auth";
import { buildSchedule, toISO, validateSettings } from "../lib/studyPlanner";
import { buildUnits } from "../lib/syllabus";
import { useStudyPlan } from "../lib/useStudyPlan";
import { useYear9Scope } from "../lib/useCorePapers";
import { cx } from "../lib/utils";

const WEEK = [
  { d: 6, label: "Saturday" },
  { d: 0, label: "Sunday" },
  { d: 1, label: "Monday" },
  { d: 2, label: "Tuesday" },
  { d: 3, label: "Wednesday" },
  { d: 4, label: "Thursday" },
  { d: 5, label: "Friday" },
];

const PHASE = {
  learn: { label: "Learning", tone: "bg-accent text-accent-foreground" },
  revise: { label: "Revision", tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  final: { label: "Final week", tone: "bg-red-500/15 text-red-700 dark:text-red-300" },
  exam_day: { label: "Exam day", tone: "bg-red-500 text-white" },
};

const inputCls =
  "h-10 w-full min-w-0 rounded-xl border border-border/60 bg-background px-3 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/25";
const primaryBtn =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50";
const outlineBtn =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border/60 bg-transparent px-4 text-sm font-medium transition hover:bg-muted disabled:opacity-50";

const DEFAULT_SCHOOL = [0, 1, 2, 3, 4];

// The next two Cambridge/Edexcel sessions, worked out from today. The presets used to be hardcoded
// to 2027, which is right only until the calendar moves past it.
// A <select> clips its option text without an ellipsis, so a long chapter name reads as broken
// text rather than as a shortened label. Trim it ourselves, keeping the chapter number.
function optionLabel(u, max = 34) {
  const label = String(u?.label ?? "");
  return label.length <= max ? label : `${label.slice(0, max - 1).trimEnd()}…`;
}

function nextSessions(now = new Date()) {
  const y = now.getFullYear();
  const pick = (month, day) => {
    const thisYear = new Date(y, month, day);
    return thisYear >= now ? thisYear : new Date(y + 1, month, day);
  };
  const may = pick(4, 15); // May/June session
  const oct = pick(9, 15); // Oct/Nov session
  return [
    { iso: toISO(may), label: `May/June ${may.getFullYear()}` },
    { iso: toISO(oct), label: `Oct/Nov ${oct.getFullYear()}` },
  ];
}

function toForm(settings, units) {
  const schoolByDay = new Map((settings?.school ?? []).map((b) => [Number(b.day), b]));
  const first = Math.min(Math.max(Number(settings?.current_unit) || 1, 1), Math.max(units.length, 1));
  return {
    unit: first,
    days_per_unit: settings?.days_per_unit ?? 7,
    unit_started_on: settings?.unit_started_on ?? toISO(new Date()),
    school: Object.fromEntries(
      WEEK.map(({ d }) => {
        const b = schoolByDay.get(d);
        const on = settings ? Boolean(b) : DEFAULT_SCHOOL.includes(d);
        return [d, { on, start: b?.start ?? "08:00", end: b?.end ?? "14:00" }];
      })
    ),
    lessons: (settings?.lessons ?? []).map((l) => ({ day: Number(l.day), start: l.start, end: l.end, label: l.label ?? "" })),
    exams: (settings?.exams ?? []).map((e) => ({ date: e.date, label: e.label ?? "" })),
    weekly_quiz: {
      enabled: Boolean(settings?.weekly_quiz?.enabled),
      day: Number(settings?.weekly_quiz?.day ?? 6),
      topic_id: settings?.weekly_quiz?.topic_id ?? (units[0]?.topicId ?? ""),
    },
  };
}

function toSettings(form) {
  return {
    school: WEEK.filter(({ d }) => form.school[d].on).map(({ d }) => ({
      day: d,
      start: form.school[d].start,
      end: form.school[d].end,
    })),
    lessons: form.lessons.map((l) => ({ day: Number(l.day), start: l.start, end: l.end, label: l.label.trim().slice(0, 40) })),
    exams: form.exams.map((e) => ({ date: e.date, label: e.label.trim().slice(0, 40) })),
    current_unit: Number(form.unit),
    unit_started_on: form.unit_started_on,
    days_per_unit: Number(form.days_per_unit),
    weekly_quiz: {
      enabled: Boolean(form.weekly_quiz?.enabled),
      day: Number(form.weekly_quiz?.day ?? 6),
      topic_id: form.weekly_quiz?.topic_id ? Number(form.weekly_quiz.topic_id) : null,
    },
  };
}

function Section({ title, hint, children }) {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="font-semibold tracking-tight">{title}</h3>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function SetupModal({ open, onClose, units, settings, onSave, saving }) {
  const [form, setForm] = useState(() => toForm(settings, units));
  const [error, setError] = useState("");

  const setSchool = (d, patch) => setForm((f) => ({ ...f, school: { ...f.school, [d]: { ...f.school[d], ...patch } } }));
  const setLesson = (i, patch) => setForm((f) => ({ ...f, lessons: f.lessons.map((l, j) => (j === i ? { ...l, ...patch } : l)) }));
  const setExam = (i, patch) => setForm((f) => ({ ...f, exams: f.exams.map((e, j) => (j === i ? { ...e, ...patch } : e)) }));

  async function submit() {
    const next = toSettings(form);
    const problem = validateSettings(next);
    if (problem) return setError(problem);
    setError("");
    await onSave(next);
  }

  return (
    <Modal open={open} onClose={onClose} title="Edit your study plan" maxWidth="max-w-2xl">
      <div className="space-y-7">
        <Section
          title="Where are you in the syllabus?"
          hint="Pasty moves you to the next chapter automatically after the number of days below."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="min-w-0 space-y-1 text-sm sm:col-span-2">
              <span className="font-medium">Current chapter</span>
              <select
                className={inputCls}
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: Number(e.target.value), unit_started_on: toISO(new Date()) })}
              >
                {units.map((u) => (
                  <option key={u.n} value={u.n}>
                    {optionLabel(u)}
                  </option>
                ))}
              </select>
            </label>
            <label className="min-w-0 space-y-1 text-sm">
              <span className="font-medium">Days per chapter</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={60}
                className={inputCls}
                value={form.days_per_unit}
                onChange={(e) => setForm({ ...form, days_per_unit: e.target.value })}
              />
            </label>
            <label className="min-w-0 space-y-1 text-sm">
              <span className="font-medium">Started this chapter on</span>
              <input
                type="date"
                className={inputCls}
                value={form.unit_started_on}
                onChange={(e) => setForm({ ...form, unit_started_on: e.target.value })}
              />
            </label>
          </div>
        </Section>

        <Section title="Exams" hint="Add your exam dates. Closer exams automatically boost revision.">
          <div className="space-y-2">
            {form.exams.map((e, i) => (
              <div key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-xl border border-border/60 p-2.5 sm:grid-cols-[10rem_1fr_auto]">
                <input type="date" className={inputCls} value={e.date} onChange={(ev) => setExam(i, { date: ev.target.value })} aria-label="Exam date" />
                <input className={cx(inputCls, "col-span-2 sm:col-span-1 sm:col-start-2")} placeholder="e.g. Paper 4" maxLength={40} value={e.label} onChange={(ev) => setExam(i, { label: ev.target.value })} />
                <button type="button" className={cx(outlineBtn, "px-3 sm:col-start-3 sm:row-start-1")} aria-label="Remove exam" onClick={() => setForm({ ...form, exams: form.exams.filter((_, j) => j !== i) })}>
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
            {form.exams.length < 20 && (
              <button type="button" className={outlineBtn} onClick={() => setForm({ ...form, exams: [...form.exams, { date: "", label: "" }] })}>
                <Plus className="size-4" /> Add an exam
              </button>
            )}
          </div>
        </Section>

        <Section title="Busy days & private lessons (other subjects)" hint="Pasty lightens Biology on heavy lesson/quiz days in other subjects.">
          <div className="space-y-2">
            {form.lessons.map((l, i) => (
              <div key={i} className="grid grid-cols-2 gap-2 rounded-xl border border-border/60 p-2.5 sm:grid-cols-[8rem_1fr_1fr_1fr_auto]">
                <select className={inputCls} value={l.day} onChange={(e) => setLesson(i, { day: Number(e.target.value) })} aria-label="Lesson day">
                  {WEEK.map(({ d, label }) => (
                    <option key={d} value={d}>{label}</option>
                  ))}
                </select>
                <input type="time" className={inputCls} value={l.start} onChange={(e) => setLesson(i, { start: e.target.value })} aria-label="Lesson start" />
                <input type="time" className={inputCls} value={l.end} onChange={(e) => setLesson(i, { end: e.target.value })} aria-label="Lesson end" />
                <input className={inputCls} placeholder="e.g. Physics quiz" maxLength={40} value={l.label} onChange={(e) => setLesson(i, { label: e.target.value })} />
                <button type="button" className={cx(outlineBtn, "px-3")} aria-label="Remove lesson" onClick={() => setForm({ ...form, lessons: form.lessons.filter((_, j) => j !== i) })}>
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
            {form.lessons.length < 30 && (
              <button type="button" className={outlineBtn} onClick={() => setForm({ ...form, lessons: [...form.lessons, { day: 6, start: "17:00", end: "19:00", label: "" }] })}>
                <Plus className="size-4" /> Add busy slot / lesson
              </button>
            )}
          </div>
        </Section>

        <Section title="School hours" hint="Tick school days so study sessions fit your free afternoon/evening windows.">
          <div className="space-y-2">
            {WEEK.map(({ d, label }) => (
              <div key={d} className="grid grid-cols-[1fr_auto_auto] items-center gap-2 sm:grid-cols-[9rem_1fr_1fr]">
                <label className="flex min-w-0 items-center gap-2 text-sm">
                  <input type="checkbox" checked={form.school[d].on} onChange={(e) => setSchool(d, { on: e.target.checked })} className="size-4" />
                  <span className="truncate">{label}</span>
                </label>
                <input type="time" disabled={!form.school[d].on} className={cx(inputCls, "w-28 sm:w-full")} value={form.school[d].start} onChange={(e) => setSchool(d, { start: e.target.value })} aria-label={`${label} school start`} />
                <input type="time" disabled={!form.school[d].on} className={cx(inputCls, "w-28 sm:w-full")} value={form.school[d].end} onChange={(e) => setSchool(d, { end: e.target.value })} aria-label={`${label} school end`} />
              </div>
            ))}
          </div>
        </Section>

        {error && <p className="rounded-xl border border-destructive/40 p-3 text-sm text-destructive">{error}</p>}

        <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
          <button type="button" className={outlineBtn} onClick={onClose}>Cancel</button>
          <button type="button" className={primaryBtn} onClick={submit} disabled={saving}>
            {saving ? "Saving…" : "Save plan"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function DayCard({ day, isToday }) {
  const phase = PHASE[day.phase] ?? PHASE.learn;
  const date = day.date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  return (
    <Card className={cx("flex flex-col", isToday && "border-primary/50")}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="rounded-full bg-muted px-2.5 py-1 font-semibold">{isToday ? `Today · ${date}` : date}</span>
        <span className={cx("rounded-full px-2.5 py-1 font-semibold", phase.tone)}>{phase.label}</span>
      </div>
      <p className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
        <Clock className="size-3.5" /> ~{day.minutes} min · {day.targetQuestions} Qs
        {day.examInDays != null && day.examInDays > 0 && ` · exam in ${day.examInDays}d`}
      </p>

      <ul className="mt-3 flex-1 space-y-2.5">
        {day.sessions.map((s, i) => (
          <li key={i} className="rounded-xl border border-border/60 p-3">
            <p className="text-xs font-semibold text-primary">
              {s.start ? `${s.start} – ${s.end}` : "Flexible time"} · {s.minutes} min
            </p>
            <p className="mt-1 text-sm font-semibold leading-snug">{s.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{s.text}</p>
            <Link to={s.link} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
              {s.linkLabel} <ChevronRight className="size-3.5" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

// Step 1 Progressive Onboarding: just ONE question ("When is your next exam?")
function QuickOnboardingCard({ units, onQuickStart, saving }) {
  // No pre-filled date: a date five months out made every plan built on it meaningless. A student who
  // does not know his exam date can leave it empty and the plan says so instead of pretending.
  const [examDate, setExamDate] = useState("");
  const [currentUnit, setCurrentUnit] = useState(1);
  const sessions = nextSessions();

  return (
    <Card className="space-y-4 border-primary/40 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Sparkles className="size-5" />
        </span>
        <div>
          <h2 className="text-base font-semibold tracking-tight">Build your personal plan in 10 seconds</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Tell us when your next exam is if you know it — without a date the plan keeps a steady learning
            pace instead of counting down. School hours and weekly quizzes can be set later.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span className="font-medium">When is your next exam? (optional)</span>
          <input
            type="date"
            value={examDate}
            onChange={(e) => setExamDate(e.target.value)}
            className={inputCls}
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Chapter you're studying now</span>
          <select
            value={currentUnit}
            onChange={(e) => setCurrentUnit(Number(e.target.value))}
            className={inputCls}
          >
            {units.map((u) => (
              <option key={u.n} value={u.n}>
                {optionLabel(u)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => onQuickStart(examDate || null, currentUnit)}
          disabled={saving}
          className={primaryBtn}
        >
          {saving ? "Creating plan…" : "Create my study plan"}
        </button>
        {/* Two dated choices, shaped like buttons so nobody has to guess they can be pressed */}
        <div className="space-y-1.5">
          <span className="block text-xs text-muted-foreground">Or use a session date</span>
          <div className="flex flex-wrap gap-2">
          {sessions.map((s) => (
            <button
              key={s.iso}
              type="button"
              onClick={() => setExamDate(s.iso)}
              aria-pressed={examDate === s.iso}
              className={cx(
                "inline-flex h-8 items-center gap-1 rounded-lg border px-3 text-xs font-medium transition",
                examDate === s.iso
                  ? "border-primary bg-primary/15 font-semibold text-primary ring-1 ring-primary/30"
                  : "border-border/60 bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {examDate === s.iso && <Check className="size-3.5" aria-hidden="true" />}
              {s.label}
            </button>
          ))}
          </div>
        </div>
      </div>
    </Card>
  );
}

// Weekly Quiz Radar Card (simple recurring weekly quiz day + chapter)
function WeeklyQuizCard({ units, settings, onSave, saving }) {
  const wq = settings?.weekly_quiz ?? { enabled: false, day: 6, topic_id: units[0]?.topicId ?? "" };
  const [enabled, setEnabled] = useState(Boolean(wq.enabled));
  const [day, setDay] = useState(Number(wq.day ?? 6));
  const [topicId, setTopicId] = useState(wq.topic_id || (units[0]?.topicId ?? ""));

  async function saveQuiz(nextEnabled, nextDay, nextTopic) {
    setEnabled(nextEnabled);
    setDay(nextDay);
    setTopicId(nextTopic);
    await onSave({
      ...settings,
      weekly_quiz: {
        enabled: nextEnabled,
        day: Number(nextDay),
        topic_id: nextTopic ? Number(nextTopic) : null,
      },
    });
  }

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <CalendarCheck2 className="size-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold tracking-tight">Weekly Biology Quiz</h3>
            <p className="text-xs text-muted-foreground">
              Have a recurring quiz with your teacher? Pasty boosts that chapter 2 days before.
            </p>
          </div>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
          <input
            type="checkbox"
            checked={enabled}
            disabled={saving}
            onChange={(e) => saveQuiz(e.target.checked, day, topicId)}
            className="size-4 accent-primary"
          />
          {enabled ? "Active" : "Enable"}
        </label>
      </div>

      {enabled && (
        <div className="mt-3.5 grid gap-2.5 border-t border-border/60 pt-3.5 sm:grid-cols-2">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-muted-foreground">Quiz day every week</span>
            <select
              value={day}
              disabled={saving}
              onChange={(e) => saveQuiz(true, Number(e.target.value), topicId)}
              className={inputCls}
            >
              {WEEK.map((w) => (
                <option key={w.d} value={w.d}>
                  Every {w.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium text-muted-foreground">This week's quiz chapter</span>
            <select
              value={topicId}
              disabled={saving}
              onChange={(e) => saveQuiz(true, day, e.target.value)}
              className={inputCls}
            >
              {units.map((u) => (
                <option key={u.topicId} value={u.topicId}>
                  {optionLabel(u)}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </Card>
  );
}

export default function StudyPlanner({ board, topics, stats }) {
  const { loading, settings, unavailable, save } = useStudyPlan();
  const { profile } = useAuth();
  const yearScope = useYear9Scope(profile); // Year 9 Cambridge: Core papers only
  const scope = yearScope.active ? yearScope.allowed : null;
  const { toast, show, dismiss } = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showWeek, setShowWeek] = useState(false);

  const units = useMemo(() => buildUnits(board, topics), [board, topics]);
  const schedule = useMemo(
    () => (settings && units.length ? buildSchedule(settings, units, stats, board, undefined, 7, scope) : null),
    [settings, units, stats, board, scope]
  );

  async function handleQuickStart(examDate, currentUnit) {
    setSaving(true);
    const next = {
      school: DEFAULT_SCHOOL.map((d) => ({ day: d, start: "08:00", end: "14:00" })),
      lessons: [],
      exams: examDate ? [{ date: examDate, label: "Biology Exam" }] : [],
      current_unit: Number(currentUnit) || 1,
      unit_started_on: toISO(new Date()),
      days_per_unit: 7,
      weekly_quiz: { enabled: false, day: 6, topic_id: units[0]?.topicId ?? null },
    };
    const { error } = await save(next);
    setSaving(false);
    if (error) return show("Couldn't save your plan. Check your connection.", "error");
    show("Your study plan is ready!");
  }

  async function onSave(next) {
    setSaving(true);
    const { error } = await save(next);
    setSaving(false);
    if (error) return show("Couldn't save your plan. Check your connection and try again.", "error");
    setOpen(false);
    show("Study plan updated");
  }

  async function nextUnitNow() {
    if (!settings || !schedule?.now.nextUnit) return;
    const { error } = await save({ ...settings, current_unit: schedule.now.nextUnit.n, unit_started_on: toISO(new Date()) });
    if (error) show("Couldn't update your plan.", "error");
    else show(`Moved to ${schedule.now.nextUnit.label}`);
  }

  if (loading || units.length === 0 || unavailable) return null;

  const now = schedule?.now;
  const exam = schedule?.nextExam;

  return (
    <section className="space-y-4">
      {!settings ? (
        <QuickOnboardingCard units={units} onQuickStart={handleQuickStart} saving={saving} />
      ) : (
        schedule && (
          <>
            {/* Compact header strip (keeps the setup form tucked inside the Edit modal) */}
            <Card className="flex flex-wrap items-center gap-x-6 gap-y-3 p-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                  <GraduationCap className="size-5" />
                </span>
                <div className="min-w-0 text-sm">
                  {now.finished ? (
                    <>
                      <p className="font-semibold">Syllabus complete</p>
                      <p className="text-xs text-muted-foreground">Focused on revision & past papers</p>
                    </>
                  ) : (
                    <>
                      <p className="truncate font-semibold">Current: {now.unit?.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {now.nextUnit
                          ? `Next: ${now.nextUnit.label} in ${now.daysLeft}d`
                          : "Final chapter"}
                      </p>
                    </>
                  )}
                </div>
              </div>

              {exam ? (
                <div className="text-sm">
                  <p className="font-semibold">{exam.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {exam.daysTo === 0 ? "Today" : `In ${exam.daysTo} ${exam.daysTo === 1 ? "day" : "days"}`}
                  </p>
                </div>
              ) : (
                <div className="text-sm">
                  <p className="font-semibold">No exam date yet</p>
                  <p className="text-xs text-muted-foreground">
                    Steady learning pace, not a countdown · add your date under Edit plan
                  </p>
                </div>
              )}

              <div className="ml-auto flex flex-wrap items-center gap-2">
                {now.nextUnit && (
                  <button type="button" className={cx(outlineBtn, "h-9 px-3 text-xs")} onClick={nextUnitNow}>
                    Finished chapter →
                  </button>
                )}
                <button type="button" className={cx(outlineBtn, "h-9 px-3 text-xs")} onClick={() => setOpen(true)}>
                  <Settings2 className="size-3.5" /> Edit plan
                </button>
              </div>
            </Card>

            {/* Weekly Quiz Card */}
            <WeeklyQuizCard units={units} settings={settings} onSave={onSave} saving={saving} />

            {/* Collapsible 7-day schedule so the page stays short & focused on today */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowWeek((v) => !v)}
                className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition hover:text-foreground"
              >
                <CalendarClock className="size-4 text-primary" />
                {showWeek ? "Hide 7-day schedule" : "View full 7-day schedule"}
                {showWeek ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
              </button>

              {showWeek && (
                <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {schedule.days.map((d, i) => (
                    <DayCard key={d.iso} day={d} isToday={i === 0} />
                  ))}
                </div>
              )}
            </div>
          </>
        )
      )}

      {open && <SetupModal open={open} onClose={() => setOpen(false)} units={units} settings={settings} onSave={onSave} saving={saving} />}
      <Toast toast={toast} onClose={dismiss} />
    </section>
  );
}
