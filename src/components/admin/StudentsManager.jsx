import { useEffect, useMemo, useState } from "react";
import { LoaderCircle, MessageCircle, Search } from "lucide-react";

import { inputClass } from "../AuthLayout";
import Card from "../Card";
import { formatDate, planOf, waDigits } from "../../lib/plan";
import { BOARDS, boardLabel } from "../../lib/practice";
import { supabase } from "../../lib/supabase";
import { cx } from "../../lib/utils";

const LIMIT = 1000;
const COLUMNS =
  "id, full_name, username, board, school_year, school, phone, parent_phone, is_admin, subscription_tier, subscription_expires_at, created_at";

const STATUS_STYLE = {
  pro: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  expired: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  free: "bg-muted text-muted-foreground",
};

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
  const [busyId, setBusyId] = useState(null);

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

  async function setPro(student, activate) {
    if (!activate && !window.confirm(`Switch ${student.full_name} back to the Free plan?`)) return;
    setBusyId(student.id);
    setError("");
    const { data, error: dbError } = await supabase.rpc("admin_set_subscription", {
      p_student: student.id,
      p_activate: activate,
    });
    setBusyId(null);
    if (dbError) return setError(dbError.message);
    setRows((list) => list.map((r) => (r.id === student.id ? { ...r, ...data } : r)));
  }

  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (rows ?? []).filter((s) => {
      if (board && s.board !== board) return false;
      if (status && planOf(s).state !== status) return false;
      if (!needle) return true;
      return [s.full_name, s.username, s.school, s.phone, s.parent_phone]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(needle));
    });
  }, [rows, search, board, status]);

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
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[60rem] text-left text-sm">
            <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                {["Student", "Board", "Year", "School", "WhatsApp", "Parent WhatsApp", "Plan", ""].map((h) => (
                  <th key={h || "actions"} className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">
                    No students match.
                  </td>
                </tr>
              )}
              {shown.map((s) => {
                const plan = planOf(s);
                const busy = busyId === s.id;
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
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className={cx("rounded-full px-2.5 py-1 text-xs font-semibold", STATUS_STYLE[plan.state])}>
                        {plan.state === "pro" ? "Pro" : plan.state === "expired" ? "Expired" : "Free"}
                      </span>
                      {plan.expires && (
                        <div className="mt-1 text-xs text-muted-foreground">
                          {plan.state === "expired" ? "Ended" : "Until"} {formatDate(plan.expires)}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setPro(s, true)}
                          disabled={busy}
                          className={cx(
                            "inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition disabled:opacity-60",
                            plan.active
                              ? "border border-border hover:bg-muted"
                              : "bg-primary text-primary-foreground shadow-sm shadow-primary/30 hover:opacity-90"
                          )}
                        >
                          {busy && <LoaderCircle className="size-3.5 animate-spin" />}
                          {plan.active ? "Extend 1 year" : "Activate Pro (1 Year)"}
                        </button>
                        {s.subscription_tier === "pro" && (
                          <button
                            type="button"
                            onClick={() => setPro(s, false)}
                            disabled={busy}
                            className="inline-flex h-9 items-center rounded-lg border border-border px-3.5 text-xs font-semibold text-muted-foreground transition hover:border-red-500/50 hover:text-red-600 disabled:opacity-60"
                          >
                            Deactivate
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
    </section>
  );
}
