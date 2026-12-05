import { useEffect, useMemo, useState } from "react";
import { Check, FileText, KeyRound, LoaderCircle, MessageCircle, RotateCcw, Search, Trash2, Users } from "lucide-react";

import { inputClass } from "../AuthLayout";
import Card from "../Card";
import Modal from "../Modal";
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
import DeleteStudentModal from "./DeleteStudentModal";
import ResetPasswordModal from "./ResetPasswordModal";
import WeeklyReportModal from "./WeeklyReportModal";

const LIMIT = 1000;
const COLUMNS =
  "id, full_name, username, board, school_year, school, phone, parent_phone, is_admin, subscription_tier, subscription_expires_at, created_at, referral_code, referred_by";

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

function ReferralsModal({ student, invited, onClose }) {
  if (!student) return null;
  const subscribed = invited.filter((f) => planOf(f).state === "pro").length;

  return (
    <Modal open={Boolean(student)} onClose={onClose} title={`Referrals by ${student.full_name}`} maxWidth="max-w-xl">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/60 bg-muted/40 p-3 text-xs">
          <span>
            Invite code: <strong className="font-mono">{student.referral_code}</strong>
          </span>
          <span>·</span>
          <span>
            Total signed up: <strong>{invited.length}</strong>
          </span>
          <span>·</span>
          <span className="text-emerald-700 dark:text-emerald-300">
            Subscribed (Pro): <strong>{subscribed}</strong>
          </span>
        </div>

        {invited.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No friends have signed up with this student's invite code yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border/60">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-3.5 py-2.5">Account / Name</th>
                  <th className="px-3.5 py-2.5">Joined</th>
                  <th className="px-3.5 py-2.5">Subscription</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {invited.map((friend) => {
                  const p = planOf(friend);
                  return (
                    <tr key={friend.id}>
                      <td className="px-3.5 py-2.5">
                        <div className="font-medium">{friend.full_name}</div>
                        <div className="text-xs text-muted-foreground">@{friend.username}</div>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-xs text-muted-foreground">
                        {formatDate(friend.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-semibold", STATUS_STYLE[p.state])}>
                          {p.state === "pro" ? "Subscribed (Pro)" : p.state === "expired" ? "Expired" : "Free"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default function StudentsManager() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [board, setBoard] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(null);
  const [weekly, setWeekly] = useState(null);
  const [weeklyError, setWeeklyError] = useState("");
  const [sent, setSent] = useState(new Map());
  const [topicById, setTopicById] = useState(new Map());
  const [sentFilter, setSentFilter] = useState("");
  const [reportOf, setReportOf] = useState(null);
  const [resetOf, setResetOf] = useState(null);
  const [deleteOf, setDeleteOf] = useState(null);
  const [referralsOf, setReferralsOf] = useState(null);
  const { toast, show, dismiss } = useToast();

  useEffect(() => {
    let cancelled = false;
    supabase
      .from("profiles")
      .select(COLUMNS)
      .eq("role", "student")
      .order("created_at", { ascending: false })
      .limit(LIMIT)
      .then(({ data, error: dbError }) => {
        if (cancelled) return;
        if (dbError) setError(dbError.message);
        else setRows(data);
      });
    return () => {
      cancelled = true;
    };
  }, []);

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

  // Group invited friends by referrer's normalized referral_code
  const referralsByCode = useMemo(() => {
    const map = new Map();
    for (const s of rows ?? []) {
      const ref = String(s.referred_by ?? "").trim().toLowerCase();
      if (!ref) continue;
      if (!map.has(ref)) map.set(ref, []);
      map.get(ref).push(s);
    }
    return map;
  }, [rows]);

  const reports = useMemo(() => {
    const map = new Map();
    if (!weekly || !rows) return map;
    for (const s of rows) map.set(s.id, buildWeeklyReport(s, weekly.byStudent.get(s.id), topicById));
    return map;
  }, [rows, weekly, topicById]);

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
      if (sentFilter === "referrals") {
        const code = String(s.referral_code ?? "").trim().toLowerCase();
        if (!code || !(referralsByCode.get(code)?.length > 0)) return false;
      }
      if (!needle) return true;
      return [s.full_name, s.username, s.school, s.phone, s.parent_phone, s.referral_code, s.referred_by]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(needle));
    });
  }, [rows, search, board, status, sentFilter, sent, reports, referralsByCode]);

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
            placeholder="Search name, username, school, number or invite code"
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
        <select aria-label="Filter by activity or referrals" value={sentFilter} onChange={(e) => setSentFilter(e.target.value)} className={cx(inputClass, "w-auto")}>
          <option value="">All students</option>
          <option value="referrals">Has referrals</option>
          <option value="todo">Report not sent this week</option>
          <option value="sent">Report sent this week</option>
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
          <table className="w-full min-w-[90rem] text-left text-sm">
            <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                {["Student", "Board", "Year", "School", "WhatsApp", "Parent WhatsApp", "Invite code", "Referrals", "Referred by", "Last 7 Days", "Current plan", "Change plan"].map((h) => (
                  <th key={h || "actions"} className={cx("px-4 py-3 font-medium", h === "Last 7 Days" && "min-w-[17rem]")}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.length === 0 && (
                <tr>
                  <td colSpan={12} className="px-4 py-10 text-center text-muted-foreground">
                    No students match.
                  </td>
                </tr>
              )}
              {shown.map((s) => {
                const plan = planOf(s);
                const working = busy?.id === s.id;
                const code = String(s.referral_code ?? "").trim().toLowerCase();
                const invited = code ? referralsByCode.get(code) ?? [] : [];
                const subscribedCount = invited.filter((f) => planOf(f).state === "pro").length;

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
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{boardLabel(s.board)}</td>
                    <td className="whitespace-nowrap px-4 py-3">{s.school_year || "—"}</td>
                    <td className="px-4 py-3">{s.school || "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3"><Phone value={s.phone} /></td>
                    <td className="whitespace-nowrap px-4 py-3"><Phone value={s.parent_phone} /></td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{s.referral_code || "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {invited.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setReferralsOf(s)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary transition hover:bg-primary/20"
                        >
                          <Users className="size-3.5" />
                          {invited.length} invited · {subscribedCount} Pro
                        </button>
                      ) : (
                        <span className="text-xs text-muted-foreground">0</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{s.referred_by || "—"}</td>
                    <td className="min-w-[17rem] px-4 py-3">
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
                                className="inline-flex h-9 min-w-[11.5rem] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-primary/40 bg-accent px-4 py-1.5 text-xs font-semibold leading-none text-accent-foreground transition hover:border-primary"
                              >
                                <FileText className="size-3.5 shrink-0" /> Send Weekly Report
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
                        {!s.is_admin && (
                          <button
                            type="button"
                            onClick={() => setDeleteOf(s)}
                            title="Permanently delete this student's account"
                            className="col-span-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-red-500/40 px-2 text-xs font-semibold text-red-600 transition hover:bg-red-500/10 dark:text-red-400"
                          >
                            <Trash2 className="size-3.5" /> Delete Account · حذف الحساب
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <ReferralsModal
        student={referralsOf}
        invited={
          referralsOf?.referral_code
            ? referralsByCode.get(String(referralsOf.referral_code).trim().toLowerCase()) ?? []
            : []
        }
        onClose={() => setReferralsOf(null)}
      />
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
      <DeleteStudentModal
        student={deleteOf}
        onClose={() => setDeleteOf(null)}
        onDeleted={(s) => {
          setRows((list) => (list ? list.filter((r) => r.id !== s.id) : list));
          show(`${s.full_name || s.username} was deleted`);
        }}
      />
      <Toast toast={toast} onClose={dismiss} />
    </section>
  );
}
