import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

import Card from "../Card";
import { supabase } from "../../lib/supabase";

// Counts straight from the database, never a stored number: public.admin_question_stats() reads
// the questions table on every call and returns totals, per paper and per topic in one answer.
// It returns null for anyone who is not an admin, which is why a null here is a real message
// and not an empty screen.
function Figure({ label, value, hint, tone }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${tone ?? ""}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Table({ title, note, rows, firstHeader }) {
  if (!rows?.length) return null;
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
      <div className="max-h-96 overflow-auto rounded-xl border border-border/60">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-muted/80 backdrop-blur">
            <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-3 py-2 font-semibold">{firstHeader}</th>
              <th className="px-3 py-2 text-right font-semibold">Published</th>
              <th className="px-3 py-2 text-right font-semibold">Not published</th>
              <th className="px-3 py-2 text-right font-semibold">Free (published)</th>
              <th className="px-3 py-2 text-right font-semibold">Published, missing its figure</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={`${row.paper ?? row.topic_id ?? i}`} className="border-t border-border/50">
                <td className="px-3 py-1.5">{row.paper ?? row.topic ?? "Unassigned"}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{row.published}</td>
                <td className="px-3 py-1.5 text-right tabular-nums text-muted-foreground">{row.unpublished}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{row.free_published}</td>
                <td className="px-3 py-1.5 text-right tabular-nums text-amber-600 dark:text-amber-400">
                  {row.published_incomplete}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function QuestionStats() {
  const [data, setData] = useState(null);
  const [state, setState] = useState("loading"); // loading | ok | denied | error
  const [message, setMessage] = useState("");
  const [at, setAt] = useState(null);

  const load = useCallback(async () => {
    setState("loading");
    const { data: result, error } = await supabase.rpc("admin_question_stats");
    if (error) {
      setState("error");
      setMessage(error.message || "Could not read the counts.");
      return;
    }
    if (!result) {
      setState("denied");
      setMessage("This account is not an admin, so the counts are not available.");
      return;
    }
    setData(result);
    setAt(new Date());
    setState("ok");
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const totals = data?.totals;

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Question bank counters</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Counted from the questions table when you open this tab{at ? `, last read ${at.toLocaleTimeString()}` : ""}.
            Nothing here is stored, so it cannot drift.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={state === "loading"}
          className="inline-flex h-9 items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium transition hover:bg-muted disabled:opacity-60"
        >
          <RefreshCw className={`size-4 ${state === "loading" ? "animate-spin" : ""}`} /> Recount
        </button>
      </div>

      {state === "denied" && (
        <Card className="text-sm text-muted-foreground">{message}</Card>
      )}
      {state === "error" && (
        <Card className="text-sm text-destructive">
          {message} If this says the function does not exist, the migration has not been run yet.
        </Card>
      )}

      {state === "ok" && totals && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Figure label="All rows" value={totals.total} />
            <Figure label="Published" value={totals.published} tone="text-emerald-600 dark:text-emerald-400" />
            <Figure label="Not published" value={totals.unpublished} />
            <Figure
              label="Free to open"
              value={totals.free_published}
              hint="Published in a free chapter: what a visitor with no account can open."
            />
            <Figure
              label="Missing its figure"
              value={totals.published_incomplete}
              tone="text-amber-600 dark:text-amber-400"
              hint="Published rows that name a figure or table and carry no picture. At least this many: a question that needs one without naming it is not counted."
            />
          </div>

          <Table
            title="By paper"
            firstHeader="Paper"
            rows={data.papers}
            note="Every paper value that exists in the table, including any that are not in the app's list."
          />

          <Table
            title="By chapter"
            firstHeader="Chapter"
            rows={data.topics}
            note="Named from the topics table, so an id is never shown where a title exists."
          />
        </>
      )}
    </section>
  );
}
