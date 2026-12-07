import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Bookmark, CheckCircle2, History as HistoryIcon, LoaderCircle, Lock, Play, RotateCcw } from "lucide-react";

import { inputClass } from "../components/AuthLayout";
import Card from "../components/Card";
import EmptyState from "../components/EmptyState";
import ResultBadge from "../components/ResultBadge";
import RevisionQuestionItem from "../components/RevisionQuestionItem";
import Segmented from "../components/Segmented";
import VideoModal from "../components/VideoModal";
import { chapterLabel, fetchTopics, latestMissedIds, resultOf } from "../lib/analytics";
import { useAuth } from "../lib/auth";
import {
  cambridgeTrack,
  CORE_PAPER_OPTIONS,
  paperShort,
  studentPapersFor,
  visiblePapers,
} from "../lib/practice";
import { supabase } from "../lib/supabase";
import { useStudentStats } from "../lib/useStudentStats";
import { cx } from "../lib/utils";

const QUESTION_FIELDS =
  "id, board, paper, format, topic_id, stem, stem_image_urls, options, correct_option, mark_scheme, mark_scheme_points, mark_scheme_image_urls, max_marks, year, session, variant, question_number, sub_label, video_url, topic:topics(chapter_number, title)";

function MistakesTab({ profile, board, answers, topics, topicById, onPlayVideo }) {
  const core = cambridgeTrack(profile, board) === "core9"; // Year 9: the Core-only paper list
  const [questions, setQuestions] = useState(null);
  const [error, setError] = useState(false);
  const [paper, setPaper] = useState("");
  const [topicId, setTopicId] = useState("");

  // Latest attempt per question (answers is newest-first)
  const { missedIds, latestAttemptByQ } = useMemo(() => {
    const ids = latestMissedIds(answers);
    const map = new Map();
    for (const a of answers) {
      if (!map.has(a.question_id)) map.set(a.question_id, a);
    }
    return { missedIds: ids, latestAttemptByQ: map };
  }, [answers]);

  useEffect(() => {
    if (missedIds.length === 0) {
      setQuestions([]);
      return;
    }
    let cancelled = false;
    supabase
      .from("questions")
      .select(QUESTION_FIELDS)
      .in("id", missedIds.slice(0, 200))
      .then(({ data, error: dbErr }) => {
        if (cancelled) return;
        if (dbErr) {
          setError(true);
          return;
        }
        const byId = new Map((data ?? []).map((q) => [q.id, q]));
        setQuestions(missedIds.map((id) => byId.get(id)).filter((q) => q && q.board === board));
      });
    return () => {
      cancelled = true;
    };
  }, [missedIds, board]);

  const chapterOptions = useMemo(() => {
    const ids = new Set((questions ?? []).map((q) => q.topic_id).filter((id) => id != null));
    return topics.filter((t) => ids.has(t.id));
  }, [questions, topics]);

  const allowed = visiblePapers(profile, board, paper); // null = no restriction, [] = nothing
  const filtered = (questions ?? []).filter(
    (q) =>
      (!allowed || allowed.includes(q.paper)) &&
      (!topicId || String(q.topic_id) === topicId)
  );

  if (error) {
    return (
      <Card className="text-center text-sm text-muted-foreground">
        We couldn't load your missed questions. Please refresh the page.
      </Card>
    );
  }
  if (questions === null) {
    return <p className="py-16 text-center text-sm text-muted-foreground">Loading your mistakes…</p>;
  }
  if (questions.length === 0) {
    return (
      <EmptyState
        icon={CheckCircle2}
        title="No mistakes to review right now!"
        action={{ to: "/practice", label: "Practise new questions" }}
      >
        Any question you miss appears here automatically — and disappears as soon as you answer it correctly.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {questions.length} {questions.length === 1 ? "question" : "questions"} to fix · Solving a question right removes it automatically.
        </p>
        <Link
          to="/practice/session?mode=wrong"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
        >
          <Play className="size-4" /> Practise all mistakes ({questions.length})
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2">
          {[{ value: "", short: core ? "All Core papers" : "All papers" }, ...(core ? CORE_PAPER_OPTIONS : studentPapersFor(board))].map((p) => (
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
          aria-label="Filter mistakes by chapter"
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
        <Card className="text-center text-sm text-muted-foreground">No mistakes match these filters.</Card>
      ) : (
        <ul className="space-y-3">
          {filtered.map((q) => (
            <li key={q.id}>
              <RevisionQuestionItem
                question={q}
                topic={topicById.get(q.topic_id)}
                lastAttempt={latestAttemptByQ.get(q.id) ?? null}
                onPlayVideo={onPlayVideo}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function BookmarksTab({ userId, profile, board, topics, topicById, onPlayVideo }) {
  const core = cambridgeTrack(profile, board) === "core9"; // Year 9: the Core-only paper list
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(false);
  const [paper, setPaper] = useState("");
  const [topicId, setTopicId] = useState("");

  useEffect(() => {
    if (!board) return;
    let cancelled = false;
    supabase
      .from("bookmarks")
      .select(`created_at, question:questions(${QUESTION_FIELDS})`)
      .order("created_at", { ascending: false })
      .limit(500)
      .then(({ data, error: dbErr }) => {
        if (cancelled) return;
        if (dbErr) {
          setError(true);
          return;
        }
        setRows((data ?? []).filter((b) => b.question && b.question.board === board));
      });
    return () => {
      cancelled = true;
    };
  }, [board]);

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
    setRows((r) => r.filter((b) => b.question.id !== questionId));
    const { error: dbErr } = await supabase
      .from("bookmarks")
      .delete()
      .eq("user_id", userId)
      .eq("question_id", questionId);
    if (dbErr) setRows(previous);
  }

  if (error) {
    return (
      <Card className="text-center text-sm text-muted-foreground">
        We couldn't load your bookmarks. Please refresh the page.
      </Card>
    );
  }
  if (rows === null) {
    return <p className="py-16 text-center text-sm text-muted-foreground">Loading bookmarks…</p>;
  }
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={Bookmark}
        title="No bookmarks yet"
        action={{ to: "/practice", label: "Go to practice" }}
      >
        While practising, tap Save on a tricky question to keep it here for quick review.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {rows.length} saved {rows.length === 1 ? "question" : "questions"} · Tap "Show answer" to test yourself first.
        </p>
        <Link
          to="/practice/session?mode=bookmarks"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
        >
          <Play className="size-4" /> Practise all bookmarks ({rows.length})
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2">
          {[{ value: "", short: core ? "All Core papers" : "All papers" }, ...(core ? CORE_PAPER_OPTIONS : studentPapersFor(board))].map((p) => (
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
          aria-label="Filter bookmarks by chapter"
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
        <Card className="text-center text-sm text-muted-foreground">No bookmarks match these filters.</Card>
      ) : (
        <ul className="space-y-3">
          {filtered.map(({ question: q }) => (
            <li key={q.id}>
              <RevisionQuestionItem
                question={q}
                topic={topicById.get(q.topic_id)}
                onPlayVideo={onPlayVideo}
                onRemove={remove}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const HISTORY_PAGE = 30;

function HistoryTab({ board, topicById }) {
  const [rows, setRows] = useState(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [fetched, setFetched] = useState(0);

  const ownBoard = (list) => list.filter((a) => a.question?.board === board);

  async function fetchPage(from) {
    const { data, error: dbErr } = await supabase
      .from("user_answers")
      .select(
        "id, selected_option, is_correct, marks_awarded, attempted_at, question:questions(board, stem, paper, topic_id, max_marks, correct_option)"
      )
      .order("attempted_at", { ascending: false })
      .range(from, from + HISTORY_PAGE - 1);
    if (dbErr) throw dbErr;
    return data;
  }

  useEffect(() => {
    if (!board) return;
    let cancelled = false;
    fetchPage(0)
      .then((data) => {
        if (cancelled) return;
        setRows(ownBoard(data));
        setFetched(data.length);
        setDone(data.length < HISTORY_PAGE);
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
      setDone(data.length < HISTORY_PAGE);
    } catch {
      setError(true);
    }
    setLoadingMore(false);
  }

  if (error) {
    return (
      <Card className="text-center text-sm text-muted-foreground">
        We couldn't load your history. Please refresh the page.
      </Card>
    );
  }
  if (rows === null) {
    return <p className="py-16 text-center text-sm text-muted-foreground">Loading practice history…</p>;
  }
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={HistoryIcon}
        title="No attempts yet"
        action={{ to: "/practice", label: "Start practicing" }}
      >
        Every question you answer will be logged here so you can track what you got right and wrong.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {rows.map((a) => {
          const q = a.question;
          const topic = topicById.get(q?.topic_id);
          const when = new Date(a.attempted_at).toLocaleString(undefined, {
            dateStyle: "medium",
            timeStyle: "short",
          });
          let detail = "";
          if (a.selected_option) {
            const wrong = !a.is_correct && q?.correct_option;
            detail = `Your answer: ${a.selected_option}${wrong ? ` · Correct: ${q.correct_option}` : ""}`;
          } else if (a.marks_awarded != null) {
            detail = `Marks: ${Number(a.marks_awarded)}${q?.max_marks ? ` / ${q.max_marks}` : ""}`;
          }

          return (
            <li key={a.id}>
              <Card className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <p className="line-clamp-2 min-w-0 flex-1 text-sm font-medium leading-relaxed">
                    {q ? q.stem?.trim() || "Picture question" : "Question unavailable"}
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
                  {detail && <span>{detail}</span>}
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
    </div>
  );
}

export default function Revision() {
  const { user, board, profile } = useAuth();
  const { loading, error, data } = useStudentStats();
  const [searchParams, setSearchParams] = useSearchParams();
  const [videoFor, setVideoFor] = useState(null);

  const tabParam = searchParams.get("tab");
  const tab = tabParam === "bookmarks" || tabParam === "history" ? tabParam : "mistakes";

  function switchTab(next) {
    setSearchParams(next === "mistakes" ? {} : { tab: next }, { replace: true });
  }

  if (loading || !board) {
    return <p className="py-24 text-center text-sm text-muted-foreground">Loading revision hub…</p>;
  }
  if (error || !data) {
    return (
      <Card className="mx-auto max-w-md text-center text-sm text-muted-foreground">
        We couldn't load your revision data. Please refresh the page.
      </Card>
    );
  }

  const { answers, topics, bookmarkCount, stats } = data;
  const topicById = new Map(topics.map((t) => [t.id, t]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <RotateCcw className="size-6 text-primary" /> Revision
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Fix your mistakes, review saved questions, and check past attempts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium">
            <Lock className="size-3.5 text-muted-foreground" />
            {board === "edexcel_4bi1" ? "Edexcel 4BI1" : "Cambridge 0610"}
          </span>
        </div>
      </div>

      <div className="max-w-full overflow-x-auto">
        <Segmented
          label="Revision sections"
          value={tab}
          onChange={switchTab}
          options={[
            { value: "mistakes", label: "My Mistakes", badge: stats.missedCount },
            { value: "bookmarks", label: "Bookmarks", badge: bookmarkCount },
            { value: "history", label: "History" },
          ]}
        />
      </div>

      {tab === "mistakes" && (
        <MistakesTab
          board={board}
          answers={answers}
          topics={topics}
          topicById={topicById}
          onPlayVideo={setVideoFor}
          profile={profile}
        />
      )}

      {tab === "bookmarks" && (
        <BookmarksTab
          userId={user.id}
          board={board}
          topics={topics}
          topicById={topicById}
          onPlayVideo={setVideoFor}
          profile={profile}
        />
      )}

      {tab === "history" && <HistoryTab board={board} topicById={topicById} />}

      <VideoModal
        open={Boolean(videoFor)}
        onClose={() => setVideoFor(null)}
        videoUrl={videoFor?.video_url}
      />
    </div>
  );
}
