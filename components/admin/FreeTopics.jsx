import { useCallback, useEffect, useMemo, useState } from "react";
import { Info, RotateCcw } from "lucide-react";

import Card from "../Card";
import Toast, { useToast } from "../Toast";
import { configFor } from "../../lib/practice";
import { supabase } from "../../lib/supabase";
import { cx } from "../../lib/utils";

const PAGE = 1000; // Supabase returns at most this many rows per request
const MAX_PAGES = 50;

// How many published questions each topic has (all of them, and the multiple-choice ones guests can practise).
// Reads only topic_id and format, in pages, so a big question bank is still counted correctly.
async function fetchCounts() {
  const counts = new Map(); // topic_id -> { published, mcq }
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await supabase
      .from("questions")
      .select("topic_id, format")
      .eq("is_published", true)
      .order("id", { ascending: true })
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) throw error;
    for (const row of data) {
      const c = counts.get(row.topic_id) ?? { published: 0, mcq: 0 };
      c.published += 1;
      if (row.format === "mcq") c.mcq += 1;
      counts.set(row.topic_id, c);
    }
    if (data.length < PAGE) break;
  }
  return counts;
}

async function fetchAll() {
  const [topics, counts] = await Promise.all([
    supabase
      .from("topics")
      .select("id, board, chapter_number, title, parent_id, is_free_topic")
      .order("board", { ascending: true })
      .order("chapter_number", { ascending: true }),
    fetchCounts(),
  ]);
  if (topics.error) throw topics.error;
  return { topics: topics.data, counts };
}

// A round on/off switch (same look as the switch on the practice setup page)
function Switch({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={cx(
        "relative h-8 w-14 shrink-0 rounded-full transition disabled:cursor-wait disabled:opacity-60",
        checked ? "bg-primary" : "bg-muted ring-1 ring-border"
      )}
    >
      <span
        className={cx(
          "absolute top-1 size-6 rounded-full bg-white shadow transition-all",
          checked ? "left-7" : "left-1"
        )}
      />
    </button>
  );
}

// Admin tab: choose which topics are free. Free topics are open to every registered student and to guests.
export default function FreeTopics() {
  const [state, setState] = useState({ status: "loading", topics: [], counts: new Map(), message: "" });
  const [pending, setPending] = useState(() => new Set()); // topic ids whose switch is being saved
  const { toast, show, dismiss } = useToast();

  const load = useCallback(() => {
    let cancelled = false;
    setState((s) => ({ ...s, status: "loading" }));
    fetchAll()
      .then(({ topics, counts }) => !cancelled && setState({ status: "ready", topics, counts, message: "" }))
      .catch((e) => {
        if (cancelled) return;
        const missing = /is_free_topic|does not exist|schema cache/i.test(e?.message || "");
        setState({
          status: "error",
          topics: [],
          counts: new Map(),
          message: missing
            ? "The free-topic switch is not set up yet. Run supabase/migrations/2026-11-18_02_stage10-part2a.sql in the Supabase SQL Editor, then refresh."
            : "Could not load the topics. Check your connection and try again.",
        });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => load(), [load]);

  async function toggle(topic) {
    if (pending.has(topic.id)) return;
    const next = !topic.is_free_topic;
    const setFlag = (value) =>
      setState((s) => ({
        ...s,
        topics: s.topics.map((t) => (t.id === topic.id ? { ...t, is_free_topic: value } : t)),
      }));

    setFlag(next); // show the change straight away
    setPending((p) => new Set(p).add(topic.id));

    const { error } = await supabase.rpc("admin_set_topic_free", { p_topic: topic.id, p_free: next });

    setPending((p) => {
      const copy = new Set(p);
      copy.delete(topic.id);
      return copy;
    });
    if (error) {
      setFlag(!next); // put it back: the database did not accept the change
      show(
        /admins only/i.test(error.message)
          ? "Only admins can change free topics."
          : `Could not change "${topic.title}": ${error.message}`,
        "error"
      );
    } else {
      show(next ? `Chapter ${topic.chapter_number} is now free` : `Chapter ${topic.chapter_number} is now locked`);
    }
  }

  const boards = useMemo(() => {
    const byBoard = new Map();
    for (const t of state.topics) byBoard.set(t.board, [...(byBoard.get(t.board) ?? []), t]);
    return [...byBoard.entries()];
  }, [state.topics]);

  return (
    <section className="space-y-6">
      <div className="flex gap-3 rounded-xl border border-border/60 bg-card p-4 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" />
        <p>
          Free topics are open to every registered student and to guests. To open only some questions of a locked
          topic, tick 'Free question' on those questions instead.
        </p>
      </div>

      {state.status === "loading" && (
        <Card className="text-center text-sm text-muted-foreground">Loading topics…</Card>
      )}

      {state.status === "error" && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-destructive/40 text-sm">
          <p role="alert" className="text-destructive">
            {state.message}
          </p>
          <button
            type="button"
            onClick={load}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium transition hover:bg-muted"
          >
            <RotateCcw className="size-3.5" /> Try again
          </button>
        </Card>
      )}

      {state.status === "ready" && boards.length === 0 && (
        <Card className="text-center text-sm text-muted-foreground">There are no topics yet.</Card>
      )}

      {state.status === "ready" &&
        boards.map(([board, topics]) => {
          const freeCount = topics.filter((t) => t.is_free_topic).length;
          return (
            <div key={board} className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold tracking-tight">{configFor(board).label}</h2>
                <p className="text-sm text-muted-foreground">
                  {freeCount} of {topics.length} topics free
                </p>
              </div>

              <Card className="divide-y divide-border/60 p-0">
                {topics.map((t) => {
                  const c = state.counts.get(t.id) ?? { published: 0, mcq: 0 };
                  const busy = pending.has(t.id);
                  return (
                    <div key={t.id} className="flex items-center gap-3 px-4 py-3 sm:gap-4 sm:px-5">
                      <span
                        className={cx(
                          "flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-semibold",
                          t.is_free_topic ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"
                        )}
                      >
                        {t.chapter_number}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={cx("text-sm font-medium leading-snug", t.parent_id && "pl-3")}>
                          {t.title}
                          {t.is_free_topic && (
                            <span className="ml-2 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                              Free
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {c.published} published {c.published === 1 ? "question" : "questions"} · {c.mcq} multiple-choice
                        </p>
                        {t.is_free_topic && c.mcq === 0 && (
                          <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                            No multiple-choice questions yet, so guests will see "Free questions are being added".
                          </p>
                        )}
                      </div>
                      <Switch
                        checked={t.is_free_topic}
                        disabled={busy}
                        onChange={() => toggle(t)}
                        label={`${t.is_free_topic ? "Lock" : "Make free"}: chapter ${t.chapter_number}, ${t.title}`}
                      />
                    </div>
                  );
                })}
              </Card>
            </div>
          );
        })}

      <Toast toast={toast} onClose={dismiss} />
    </section>
  );
}
