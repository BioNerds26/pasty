import { useEffect, useState } from "react";
import { History as HistoryIcon, LoaderCircle } from "lucide-react";

import Card from "../components/Card";
import EmptyState from "../components/EmptyState";
import ResultBadge from "../components/ResultBadge";
import { chapterLabel, fetchTopics, resultOf } from "../lib/analytics";
import { paperShort } from "../lib/practice";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

const PAGE = 30;

function answerText(a) {
  const q = a.question;
  if (a.selected_option) {
    const wrong = !a.is_correct && q?.correct_option;
    return `Your answer: ${a.selected_option}${wrong ? ` · Correct: ${q.correct_option}` : ""}`;
  }
  if (a.marks_awarded != null) {
    return `Marks: ${Number(a.marks_awarded)}${q?.max_marks ? ` / ${q.max_marks}` : ""}`;
  }
  return "";
}

export default function History() {
  const { board } = useAuth();
  const [rows, setRows] = useState(null);
  const [topics, setTopics] = useState(new Map());
  const [done, setDone] = useState(false);
  const [error, setError] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [fetched, setFetched] = useState(0); // rows read from the database so far

  // Only this board's attempts are shown
  const ownBoard = (list) => list.filter((a) => a.question?.board === board);

  async function fetchPage(from) {
    const { data, error } = await supabase
      .from("user_answers")
      .select(
        "id, selected_option, is_correct, marks_awarded, attempted_at, question:questions(board, stem, paper, topic_id, max_marks, correct_option)"
      )
      .order("attempted_at", { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    return data;
  }

  useEffect(() => {
    if (!board) return;
    let cancelled = false;
    Promise.all([fetchPage(0), fetchTopics(board)])
      .then(([data, topicList]) => {
        if (cancelled) return;
        setTopics(new Map(topicList.map((t) => [t.id, t])));
        setRows(ownBoard(data));
        setFetched(data.length);
        setDone(data.length < PAGE);
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const data = await fetchPage(fetched);
      setFetched((n) => n + data.length);
      setRows((r) => [...r, ...ownBoard(data)]);
      setDone(data.length < PAGE);
    } catch {
      setError(true);
    }
    setLoadingMore(false);
  }

  if (error) {
    return (
      <Card className="mx-auto max-w-md text-center text-sm text-muted-foreground">
        We couldn't load your history. Please refresh the page.
      </Card>
    );
  }
  if (rows === null || !board) {
    return <p className="py-24 text-center text-sm text-muted-foreground">Loading history…</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Practice history</h1>
        <p className="mt-1 text-sm text-muted-foreground">Your most recent attempts, newest first.</p>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={HistoryIcon}
          title="No attempts yet"
          action={{ to: "/practice", label: "Start practicing" }}
        >
          Every question you answer will be logged here, so you can see what you got right and wrong.
        </EmptyState>
      ) : (
        <>
          <ul className="space-y-3">
            {rows.map((a) => {
              const q = a.question;
              const topic = topics.get(q?.topic_id);
              const when = new Date(a.attempted_at).toLocaleString(undefined, {
                dateStyle: "medium",
                timeStyle: "short",
              });
              return (
                <li key={a.id}>
                  <Card className="p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <p className="line-clamp-2 min-w-0 flex-1 text-sm font-medium leading-relaxed">
                        {q ? q.stem?.trim() || "Picture question (no text)" : "This question is no longer available."}
                      </p>
                      <ResultBadge result={resultOf(a)} />
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {q?.paper && (
                        <span className="rounded-full bg-accent px-2.5 py-1 font-medium text-accent-foreground">
                          {paperShort(q.paper)}
                        </span>
                      )}
                      {topic && <span>{chapterLabel(topic)}</span>}
                      {answerText(a) && <span>{answerText(a)}</span>}
                      <span className="ml-auto">{when}</span>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>

          {!done && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-6 text-sm font-medium transition hover:bg-muted disabled:opacity-60"
              >
                {loadingMore && <LoaderCircle className="size-4 animate-spin" />}
                Load more
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
