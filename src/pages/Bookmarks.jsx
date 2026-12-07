import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark, CirclePlay, Play, Trash2 } from "lucide-react";

import { inputClass } from "../components/AuthLayout";
import Card from "../components/Card";
import EmptyState from "../components/EmptyState";
import VideoModal from "../components/VideoModal";
import { chapterLabel, fetchTopics } from "../lib/analytics";
import { useAuth } from "../lib/auth";
import {
  CORE_PAPER_OPTIONS,
  cambridgeTrack,
  paperShort,
  sessionLabel,
  studentPapersFor,
  visiblePapers,
} from "../lib/practice";
import { supabase } from "../lib/supabase";
import { cx } from "../lib/utils";

function sourceOf(q) {
  if (!q.year) return null;
  return `${q.session ? sessionLabel(q.session) + " " : ""}${q.year}${q.variant ? ` · V${q.variant}` : ""}`;
}

export default function Bookmarks() {
  const { user, board, profile } = useAuth();
  const [rows, setRows] = useState(null);
  const [topics, setTopics] = useState([]);
  const [error, setError] = useState(false);
  const [paper, setPaper] = useState("");
  const [topicId, setTopicId] = useState("");
  const [videoFor, setVideoFor] = useState(null);

  useEffect(() => {
    if (!board) return;
    let cancelled = false;
    Promise.all([
      supabase
        .from("bookmarks")
        .select(
          "created_at, question:questions(id, board, paper, format, topic_id, stem, year, session, variant, question_number, sub_label, video_url)"
        )
        .order("created_at", { ascending: false })
        .limit(500),
      fetchTopics(board),
    ])
      .then(([bookmarks, topicList]) => {
        if (cancelled) return;
        if (bookmarks.error) throw bookmarks.error;
        setTopics(topicList);
        // only this board's questions
        setRows(bookmarks.data.filter((b) => b.question && b.question.board === board));
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [board]);

  const topicById = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);

  // Only offer chapters that actually appear in the bookmarks
  const chapterOptions = useMemo(() => {
    const ids = new Set((rows ?? []).map((b) => b.question.topic_id).filter((id) => id != null));
    return topics.filter((t) => ids.has(t.id));
  }, [rows, topics]);

  const allowed = visiblePapers(profile, board, paper); // null = no restriction, [] = nothing
  const filtered = (rows ?? []).filter(
    (b) =>
      (!allowed || allowed.includes(b.question.paper)) &&
      (!topicId || String(b.question.topic_id) === topicId)
  );

  async function remove(questionId) {
    const previous = rows;
    setRows((r) => r.filter((b) => b.question.id !== questionId)); // update instantly
    const { error } = await supabase
      .from("bookmarks")
      .delete()
      .eq("user_id", user.id)
      .eq("question_id", questionId);
    if (error) setRows(previous); // put it back if it failed
  }

  if (error) {
    return (
      <Card className="mx-auto max-w-md text-center text-sm text-muted-foreground">
        We couldn't load your bookmarks. Please refresh the page.
      </Card>
    );
  }
  if (rows === null || !board) {
    return <p className="py-24 text-center text-sm text-muted-foreground">Loading bookmarks…</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Bookmarks</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {rows.length} saved {rows.length === 1 ? "question" : "questions"}
          </p>
        </div>
        {rows.length > 0 && (
          <Link
            to="/practice/session?mode=bookmarks"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
          >
            <Play className="size-4" /> Practise all bookmarks
          </Link>
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="No bookmarks yet"
          action={{ to: "/practice", label: "Go to practice" }}
        >
          While practising, tap Save on a tricky question to keep it here for later.
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap gap-2">
              {[
                { value: "", short: cambridgeTrack(profile, board) === "core9" ? "All Core papers" : "All papers" },
                ...(cambridgeTrack(profile, board) === "core9" ? CORE_PAPER_OPTIONS : studentPapersFor(board)),
              ].map((p) => (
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
            <select
              aria-label="Filter by chapter"
              value={topicId}
              onChange={(e) => setTopicId(e.target.value)}
              className={cx(inputClass, "h-10 w-auto min-w-48 max-w-full")}
            >
              <option value="">All chapters</option>
              {chapterOptions.map((t) => (
                <option key={t.id} value={t.id}>
                  {chapterLabel(t)}
                </option>
              ))}
            </select>
          </div>

          {filtered.length === 0 ? (
            <Card className="text-center text-sm text-muted-foreground">
              No bookmarks match these filters.
            </Card>
          ) : (
            <ul className="space-y-3">
              {filtered.map(({ question: q }) => {
                const topic = topicById.get(q.topic_id);
                const source = sourceOf(q);
                return (
                  <li key={q.id}>
                    <Card className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                          <span className="rounded-full bg-accent px-2.5 py-1 text-accent-foreground">
                            {paperShort(q.paper)}
                          </span>
                          {topic && (
                            <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
                              {chapterLabel(topic)}
                            </span>
                          )}
                          {source && (
                            <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
                              {source}
                            </span>
                          )}
                        </div>
                        <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm leading-relaxed">
                          {q.stem?.trim() || "Picture question (no text)"}
                        </p>
                      </div>

                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          onClick={() => setVideoFor(q)}
                          className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90"
                        >
                          <CirclePlay className="size-4" /> Video
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(q.id)}
                          aria-label="Remove bookmark"
                          className="inline-flex h-10 items-center gap-2 rounded-xl border border-border px-3.5 text-sm font-medium text-muted-foreground transition hover:border-red-500/50 hover:text-red-600"
                        >
                          <Trash2 className="size-4" /> Remove
                        </button>
                      </div>
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      <VideoModal
        open={Boolean(videoFor)}
        onClose={() => setVideoFor(null)}
        videoUrl={videoFor?.video_url}
      />
    </div>
  );
}
