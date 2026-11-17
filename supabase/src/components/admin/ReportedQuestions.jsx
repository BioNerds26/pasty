import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, LoaderCircle, Pencil, RotateCcw, Trash2 } from "lucide-react";

import Card from "../Card";
import Toast, { useToast } from "../Toast";
import { reasonLabel } from "../ReportModal";
import { configFor, paperShort, sessionLabel } from "../../lib/practice";
import { supabase } from "../../lib/supabase";
import { cx } from "../../lib/utils";

const LIMIT = 300;

// "open" is what the database calls a report nobody has handled yet; the screen calls it Pending
const OPEN = ["open", "reviewing"];
const FILTERS = [
  { value: "pending", label: "Pending" },
  { value: "resolved", label: "Resolved" },
  { value: "all", label: "All" },
];

const when = (iso) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// How many reports still need attention (for the badge on the admin tab). 0 if the table is not there yet.
export async function countPendingReports() {
  const { count, error } = await supabase
    .from("question_reports")
    .select("id", { count: "exact", head: true })
    .in("status", OPEN);
  return error ? 0 : count ?? 0;
}

// Reports students sent with the Report button. onEdit(question) opens that question in the editor.
export default function ReportedQuestions({ onEdit, onCountChange }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("pending");
  const [busyId, setBusyId] = useState(null);
  const { toast, show, dismiss } = useToast();

  useEffect(() => {
    let cancelled = false;
    supabase
      .from("question_reports")
      .select(
        "id, question_id, reason, details, status, created_at, resolved_at, student:profiles(full_name, username), question:questions(*, topic:topics(chapter_number, title))"
      )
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

  const pending = useMemo(() => (rows ?? []).filter((r) => OPEN.includes(r.status)).length, [rows]);
  useEffect(() => {
    if (rows) onCountChange?.(pending);
  }, [rows, pending, onCountChange]);

  const shown = useMemo(
    () =>
      (rows ?? []).filter((r) =>
        filter === "all" ? true : filter === "pending" ? OPEN.includes(r.status) : r.status === "resolved"
      ),
    [rows, filter]
  );

  const patch = useCallback((id, values) => setRows((list) => list.map((r) => (r.id === id ? { ...r, ...values } : r))), []);

  async function setStatus(report, status) {
    if (busyId) return;
    setBusyId(report.id);
    const resolved_at = status === "resolved" ? new Date().toISOString() : null;
    const { error: dbError } = await supabase
      .from("question_reports")
      .update({ status, resolved_at })
      .eq("id", report.id);
    setBusyId(null);
    if (dbError) return show(`Could not update: ${dbError.message}`, "error");
    patch(report.id, { status, resolved_at });
    show(status === "resolved" ? "Marked as resolved" : "Moved back to pending");
  }

  async function remove(report) {
    if (busyId || !window.confirm("Delete this report? The question itself is not touched.")) return;
    setBusyId(report.id);
    const { error: dbError } = await supabase.from("question_reports").delete().eq("id", report.id);
    setBusyId(null);
    if (dbError) return show(`Could not delete: ${dbError.message}`, "error");
    setRows((list) => list.filter((r) => r.id !== report.id));
  }

  if (rows === null && !error) {
    return <p className="py-16 text-center text-sm text-muted-foreground">Loading reports…</p>;
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Reported questions</h2>
          <p className="text-sm text-muted-foreground">
            {pending} pending · {(rows ?? []).length} in total
          </p>
        </div>
        <div role="tablist" aria-label="Report filter" className="inline-flex rounded-full border border-border bg-card p-1">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              role="tab"
              aria-selected={filter === f.value}
              onClick={() => setFilter(f.value)}
              className={cx(
                "rounded-full px-3.5 py-1 text-sm font-medium transition",
                filter === f.value ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {shown.length === 0 && !error ? (
        <Card className="text-center text-sm text-muted-foreground">
          {filter === "pending" ? "No pending reports. All clear." : "No reports here."}
        </Card>
      ) : (
        <ul className="space-y-3">
          {shown.map((r) => {
            const q = r.question;
            const isOpen = OPEN.includes(r.status);
            const working = busyId === r.id;
            const source = q?.year
              ? `${q.session ? sessionLabel(q.session) + " " : ""}${q.year}${q.variant ? ` · V${q.variant}` : ""}`
              : null;
            return (
              <li key={r.id}>
                <Card className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                    <span
                      className={cx(
                        "rounded-full px-2.5 py-1",
                        isOpen
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      )}
                    >
                      {isOpen ? "Pending" : r.status === "resolved" ? "Resolved" : "Dismissed"}
                    </span>
                    <span className="rounded-full bg-accent px-2.5 py-1 text-accent-foreground">{reasonLabel(r.reason)}</span>
                    {q && (
                      <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
                        {configFor(q.board).short} · {paperShort(q.paper)}
                        {q.topic ? ` · Ch ${q.topic.chapter_number}` : ""}
                        {source ? ` · ${source}` : ""}
                        {q.question_number ? ` · Q${q.question_number}` : ""}
                      </span>
                    )}
                    <span className="ml-auto text-muted-foreground">
                      {r.student ? `${r.student.full_name} (@${r.student.username})` : "A student"} · {when(r.created_at)}
                    </span>
                  </div>

                  {r.details && (
                    <p className="whitespace-pre-line break-words rounded-xl bg-muted/50 p-3 text-sm leading-relaxed">
                      “{r.details}”
                    </p>
                  )}

                  <p className="line-clamp-2 whitespace-pre-line break-words text-sm leading-relaxed text-muted-foreground">
                    {q ? q.stem?.trim() || "Picture question (no text)" : "This question has been deleted."}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {q && (
                      <button
                        type="button"
                        onClick={() => onEdit(q)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium transition hover:bg-muted"
                      >
                        <Pencil className="size-3.5" /> Edit question
                      </button>
                    )}
                    {isOpen ? (
                      <button
                        type="button"
                        onClick={() => setStatus(r, "resolved")}
                        disabled={working}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
                      >
                        {working ? <LoaderCircle className="size-3.5 animate-spin" /> : <Check className="size-3.5" strokeWidth={3} />}
                        Mark resolved
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setStatus(r, "open")}
                        disabled={working}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-muted-foreground transition hover:bg-muted disabled:opacity-60"
                      >
                        <RotateCcw className="size-3.5" /> Reopen
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => remove(r)}
                      disabled={working}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-muted-foreground transition hover:border-red-500/50 hover:text-red-600 disabled:opacity-60"
                    >
                      <Trash2 className="size-3.5" /> Delete
                    </button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      <Toast toast={toast} onClose={dismiss} />
    </section>
  );
}
