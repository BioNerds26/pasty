import { useEffect, useMemo, useState } from "react";
import { Check, FileText, KeyRound, LoaderCircle, MessageCircle, RotateCcw, Search } from "lucide-react";

import { inputClass } from "../AuthLayout";
import Card from "../Card";
import Skeleton from "../Skeleton";
import Toast, { useToast } from "../Toast";
import { PLANS, formatDate, planOf, waDigits } from "../../lib/plan";
import { BOARDS, boardLabel } from "../../lib/practice";
import { supabase } from "../../lib/supabase";
import { cx } from "../../lib/utils";
import {
  buildWeeklyReport,
  fetchSent,
  fetchWeeklyStats,
  rangeLabel,
  unmarkSent,
} from "../../lib/weeklyReport";
import ResetPasswordModal from "./ResetPasswordModal";
import WeeklyReportModal from "./WeeklyReportModal";

const LIMIT = 1000;
const COLUMNS =
  "id, full_name, username, board, school_year, school, phone, parent_phone, is_admin, subscription_tier, subscription_expires_at, created_at";
// referral_code / referred_by exist once supabase/growth-funnel.sql has been run
const COLUMNS_WITH_REFERRALS = `${COLUMNS}, referral_code, referred_by`;

// The three "add time" buttons. The days come from PLANS, so they always match the prices shown to students.
const ADD_BUTTONS = [
  { label: "+1 Month", plan: "monthly" },
  { label: "+3 Months", plan: "quarter" },
  { label: "+Full Session", plan: "session" },
].map((b) => ({ ...b, days: PLANS.find((p) => p.id === b.plan).days }));

const DAY_MS = 24 * 60 * 60 * 1000;

const STATUS_STYLE = {
  pro: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  expired: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  free: "bg-muted text-muted-foreground",
};

function daysLeft(date) {
  const days = Math.ceil((new Date(date).getTime() - Date.now()) / DAY_MS);
  return days <= 1 ? "1 day left" : `${days} days left`;
}

// "Last 7 Days" badge: green with activity, amber for a thin week, red for none
function WeekBadge({ report }) {
  if (report.solved === 0) {
    return (
      <span className="inline-flex rounded-full bg-red-500/15 px-2.5 py-1 text-xs font-semibold text-red-700 dark:text-red-300">
        0 Qs · Inactive
      </span>
    );
  }
  const tone =
    report.accuracy >= 70
      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
      : "bg-amber-500/15 text-amber-700 dark:text-amber-300";
  return (
    <span className={cx("inline-flex rounded-full px-2.5 py-1 text-xs font-semibold", tone)}>
      {report.solved} Qs · {report.accuracy}%
    </span>
  );
}

function Phone({ value }) {
  const digits = waDigits(value);
  if (!digits) return <span className="text-muted-foreground">—</span>;
  return (
    <a
      href={`https://wa.me/${digits}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-primary hover:underline"
    >
      <MessageCircle className="size-3.5" /> {value}
    </a>
  );
}

export default function StudentsManager() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [board, setBoard] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(null); // { id, action } while a button is working
  const [weekly, setWeekly] = useState(null); // { from, to, weekStart, byStudent } once loaded
  const [weeklyError, setWeeklyError] = useState("");
  const [sent, setSent] = useState(new Map()); // students already sent this week
  const [topicById, setTopicById] = useState(new Map());
  const [sentFilter, setSentFilter] = useState("");
  const [reportOf, setReportOf] = useState(null); // student whose report pop-up is open
  const [resetOf, setResetOf] = useState(null); // student whose password is being reset
  const { toast, show, dismiss } = useToast();

  useEffect(() => {
    let cancelled = false;
    const load = (columns) =>
      supabase
        .from("profiles")
        .select(columns)
        .eq("role", "student")
        .order("created_at", { ascending: false })
        .limit(LIMIT);
    (async () => {
      let res = await load(COLUMNS_WITH_REFERRALS);
      // the referral columns are not in the database yet: show the table without them rather than nothing
      if (res.error && /referral_code|referred_by|column/i.test(res.error.message || "")) res = await load(COLUMNS);
      if (cancelled) return;
      if (res.error) setError(res.error.message);
      else setRows(res.data);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Last-7-days numbers, the "sent this week" ticks and chapter names for the weekly reports
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [stats, topics] = await Promise.all([
          fetchWeeklyStats(),
          supabase.from("topics").select("id, board, chapter_number, title"),
        ]);
        if (topics.error) throw topics.error;
        const done = await fetchSent(stats.weekStart);
        if (cancelled) return;
        setTopicById(new Map(topics.data.map((t) => [t.id, t])));
        setSent(done);
        setWeekly(stats);
      } catch (e) {
        if (!cancelled) {
          setWeeklyError(
            /admin_weekly_stats|weekly_reports_log|schema cache|does not exist/i.test(e.message || "")
              ? "The weekly report tools are not set up yet. Run supabase/weekly-reports-manual.sql in the Supabase SQL Editor, then refresh."
              : `Could not load last-7-days activity: ${e.message}`
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Everything the table and pop-up need for one student's week
  const reports = useMemo(() => {
    const map = new Map();
    if (!weekly || !rows) return map;
    for (const s of rows) map.set(s.id, buildWeeklyReport(s, weekly.byStudent.get(s.id), topicById));
    return map;
  }, [rows, weekly, topicById]);

  // referral code -> the student who owns it, so "Referred by" can show who that is
  const ownerOfCode = useMemo(() => {
    const map = new Map();
    for (const s of rows ?? []) if (s.referral_code) map.set(s.referral_code.toLowerCase(), s);
    return map;
  }, [rows]);

  const period = weekly ? { from: weekly.from, to: weekly.to, weekStart: weekly.weekStart, label: rangeLabel(weekly.from, weekly.to) } : null;

  async function undoSent(student) {
    try {
      await unmarkSent(student.id, weekly.weekStart);
      setSent((m) => {
        const next = new Map(m);
        next.delete(student.id);
        return next;
      });
    } catch (e) {
      show(`Could not undo: ${e.message}`, "error");
    }
  }

  // Runs one of the four buttons: add days, or set Free
  async function change(student, action) {
    if (busy) return;
    const free = action === "free";
    if (free && !window.confirm(`Switch ${student.full_name} back to the Free plan?`)) return;
    setBusy({ id: student.id, action });
    setError("");
    const { data, error: dbError } = free
      ? await supabase.rpc("admin_set_subscription", { p_student: student.id, p_activate: false })
      : await supabase.rpc("admin_extend_subscription", { p_student: student.id, p_days: action });
    setBusy(null);
    if (dbError) {
      setError(`${student.full_name}: ${dbError.message}`);
      show("The plan was not changed. See the message above the table.", "error");
      return;
    }
    setRows((list) => list.map((r) => (r.id === student.id ? { ...r, ...data } : r)));
    show(
      free
        ? `${student.full_name} is now on the Free plan`
        : `${student.full_name} is Pro until ${formatDate(data.subscription_expires_at)}`
    );
  }

  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (rows ?? []).filter((s) => {
      if (board && s.board !== board) return false;
      if (status && planOf(s).state !== status) return false;
      if (sentFilter === "sent" && !sent.has(s.id)) return false;
      if (sentFilter === "todo" && sent.has(s.id)) return false;
      if (sentFilter === "inactive" && reports.get(s.id)?.solved !== 0) return false;
      if (!needle) return true;
      return [s.full_name, s.username, s.school, s.phone, s.parent_phone]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(needle));
    });
  }, [rows, search, board, status, sentFilter, sent, reports]);

  const proCount = (rows ?? []).filter((s) => planOf(s).active).length;

  if (rows === null && !error) {
    return <p className="py-16 text-center text-sm text-muted-foreground">Loading students…</p>;
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Students</h2>
          <p className="text-sm text-muted-foreground">
            {rows?.length ?? 0} registered · {proCount} on Pro
            {rows?.length === LIMIT && ` (showing the newest ${LIMIT})`}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, username, school or number"
            aria-label="Search students"
            className={cx(inputClass, "pl-10")}
          />
        </div>
        <select aria-label="Filter by board" value={board} onChange={(e) => setBoard(e.target.value)} className={cx(inputClass, "w-auto")}>
          <option value="">Both boards</option>
          {BOARDS.map((b) => (
            <option key={b.value} value={b.value}>
              {b.short}
            </option>
          ))}
        </select>
        <select aria-label="Filter by plan" value={status} onChange={(e) => setStatus(e.target.value)} className={cx(inputClass, "w-auto")}>
          <option value="">All plans</option>
          <option value="pro">Pro</option>
          <option value="free">Free</option>
          <option value="expired">Expired</option>
        </select>
        <select aria-label="Filter by weekly report" value={sentFilter} onChange={(e) => setSentFilter(e.target.value)} className={cx(inputClass, "w-auto")}>
          <option value="">All weekly reports</option>
          <option value="todo">Not sent this week</option>
          <option value="sent">Sent this week</option>
          <option value="inactive">Inactive (0 Qs)</option>
        </select>
      </div>

      {weeklyError && (
        <p role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          {weeklyError}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[86rem] text-left text-sm">
            <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                {["Student", "Board", "Year", "School", "WhatsApp", "Parent WhatsApp", "Referred by", "Last 7 Days", "Current plan", "Change plan"].map((h) => (
                  <th key={h || "actions"} className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-muted-foreground">
                    No students match.
                  </td>
                </tr>
              )}
              {shown.map((s) => {
                const plan = planOf(s);
                const working = busy?.id === s.id;
                return (
                  <tr key={s.id} className="align-middle">
                    <td className="px-4 py-3">
                      <div className="font-medium">
                        {s.full_name}
                        {s.is_admin && (
                          <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground">
                            Admin
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">@{s.username}</div>
                      {s.referral_code && (
                        <div className="mt-0.5 text-[11px] text-muted-foreground">
                          Code: <span className="font-mono">{s.referral_code}</span>
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{boardLabel(s.board)}</td>
                    <td className="whitespace-nowrap px-4 py-3">{s.school_year || "—"}</td>
                    <td className="px-4 py-3">{s.school || "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3"><Phone value={s.phone} /></td>
                    <td className="whitespace-nowrap px-4 py-3"><Phone value={s.parent_phone} /></td>
                    <td className="px-4 py-3">
                      {s.referred_by ? (
                        <div>
                          <span className="font-mono text-xs">{s.referred_by}</span>
                          <div className="text-xs text-muted-foreground">
                            {ownerOfCode.get(s.referred_by.toLowerCase())?.full_name ?? "unknown code"}
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {(() => {
                        const r = reports.get(s.id);
                        if (!r) {
                          return weeklyError ? (
                            <span className="text-muted-foreground">—</span>
                          ) : (
                            <div className="space-y-2">
                              <Skeleton className="h-6 w-28 rounded-full" />
                              <Skeleton className="h-8 w-36 rounded-lg" />
                            </div>
                          );
                        }
                        const done = sent.get(s.id);
                        return (
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2">
                              <WeekBadge report={r} />
                              <span className="text-xs text-muted-foreground">{r.activeDays}/7 days</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setReportOf(s)}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-primary/40 bg-accent px-2.5 text-xs font-semibold text-accent-foreground transition hover:border-primary"
                              >
                                <FileText className="size-3.5" /> Send Weekly Report
                              </button>
                              {done && (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                                  <Check className="size-3.5" strokeWidth={3} /> Sent This Week
                                  <button
                                    type="button"
                                    onClick={() => undoSent(s)}
                                    title="Undo: mark as not sent"
                                    aria-label={`Mark ${s.full_name} as not sent`}
                                    className="ml-0.5 inline-flex size-5 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
                                  >
                                    <RotateCcw className="size-3" />
                                  </button>
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className={cx("rounded-full px-2.5 py-1 text-xs font-semibold", STATUS_STYLE[plan.state])}>
                        {plan.state === "pro" ? "Pro" : plan.state === "expired" ? "Expired" : "Free"}
                      </span>
                      {plan.expires ? (
                        <div className="mt-1 text-xs text-muted-foreground">
                          {plan.state === "expired" ? "Ended" : "Expires"} {formatDate(plan.expires)}
                          {plan.state === "pro" && ` (${daysLeft(plan.expires)})`}
                        </div>
                      ) : (
                        plan.state === "pro" && <div className="mt-1 text-xs text-muted-foreground">No end date</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="grid w-60 grid-cols-2 gap-1.5">
                        {ADD_BUTTONS.map((b) => (
                          <button
                            key={b.label}
                            type="button"
                            onClick={() => change(s, b.days)}
                            disabled={Boolean(busy)}
                            title={`Adds ${b.days} days of Pro`}
                            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-2 text-xs font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90 disabled:opacity-60"
                          >
                            {working && busy.action === b.days && <LoaderCircle className="size-3.5 animate-spin" />}
                            {b.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => change(s, "free")}
                          disabled={Boolean(busy) || s.subscription_tier !== "pro"}
                          title={s.subscription_tier === "pro" ? "Back to the Free plan" : "Already on the Free plan"}
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border px-2 text-xs font-semibold text-muted-foreground transition hover:border-red-500/50 hover:text-red-600 disabled:opacity-50 disabled:hover:border-border disabled:hover:text-muted-foreground"
                        >
                          {working && busy.action === "free" && <LoaderCircle className="size-3.5 animate-spin" />}
                          Set Free
                        </button>
                        <button
                          type="button"
                          onClick={() => setResetOf(s)}
                          title="Set a new temporary password for this student"
                          className="col-span-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border px-2 text-xs font-semibold text-muted-foreground transition hover:border-primary hover:text-primary"
                        >
                          <KeyRound className="size-3.5" /> Reset Password
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <WeeklyReportModal
        student={reportOf}
        report={reportOf ? reports.get(reportOf.id) : null}
        period={period}
        sent={reportOf ? sent.get(reportOf.id) : null}
        onClose={() => setReportOf(null)}
        onSent={(id) => setSent((m) => new Map(m).set(id, { student_id: id, status: "sent", sent_at: new Date().toISOString() }))}
        onToast={show}
      />
      <ResetPasswordModal
        student={resetOf}
        onClose={() => setResetOf(null)}
        onDone={(s) => show(`New password set for ${s.full_name}`)}
      />
      <Toast toast={toast} onClose={dismiss} />
    </section>
  );
}
