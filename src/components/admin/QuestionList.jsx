import { useEffect, useRef, useState } from "react";
import { Pencil, Search, Trash2 } from "lucide-react";

import { inputClass } from "../AuthLayout";
import Card from "../Card";
import { BOARDS, configFor, paperShort, sessionLabel } from "../../lib/practice";
import { supabase } from "../../lib/supabase";
import { cx } from "../../lib/utils";

const LIMIT = 50;

// ilike treats % and _ as wildcards, so escape them in what the admin types
const likeSafe = (text) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

// Most recent questions, with search and filters. Edit loads one into the form above.
export default function QuestionList({ refreshKey, editingId, onEdit, onDeleted }) {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [board, setBoard] = useState("");
  const [paper, setPaper] = useState("");
  const [chapter, setChapter] = useState(""); // topic id
  const [topics, setTopics] = useState([]);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [code, setCode] = useState("");
  const [codeQuery, setCodeQuery] = useState("");
  const lastAutoOpen = useRef("");

  // wait a moment after typing before searching
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => setCodeQuery(code.trim()), 300);
    return () => clearTimeout(timer);
  }, [code]);

  // Chapters for the filter (the admin can read both boards)
  useEffect(() => {
    supabase
      .from("topics")
      .select("id, board, chapter_number, title")
      .order("chapter_number")
      .then(({ data }) => setTopics(data ?? []));
  }, []);

  useEffect(() => {
    let cancelled = false;
    let q = supabase
      .from("questions")
      .select("*, topic:topics(chapter_number, title)")
      .order("created_at", { ascending: false })
      .limit(LIMIT);
    if (codeQuery) {
      // Source code search goes to the database across all questions, ignoring the other filters
      q = q.ilike("source_code", likeSafe(codeQuery));
    } else {
      if (board) q = q.eq("board", board);
      if (paper) q = q.eq("paper", paper);
      if (chapter) q = q.eq("topic_id", Number(chapter));
      if (query) q = q.ilike("stem", `%${likeSafe(query)}%`);
    }
    q.then(({ data, error: dbError }) => {
      if (cancelled) return;
      if (dbError) setError(dbError.message);
      else {
        setError("");
        setRows(data);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [board, paper, chapter, query, codeQuery, refreshKey]);

  // An exact source code match opens straight into the editor (stem, images, mark scheme, video)
  useEffect(() => {
    if (!codeQuery || !rows) return;
    const exact = rows.find((r) => String(r.source_code ?? "").toLowerCase() === codeQuery.toLowerCase());
    const key = exact ? `${codeQuery}|${exact.id}` : "";
    if (exact && key !== lastAutoOpen.current) {
      lastAutoOpen.current = key;
      onEdit(exact);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, codeQuery]);

  async function remove(q) {
    const ok = window.confirm(
      "Delete this question for good?\n\nStudents' saved answers and bookmarks for it will be deleted too. To just hide it, edit it and untick Published instead."
    );
    if (!ok) return;
    setBusyId(q.id);
    const { error: dbError } = await supabase.from("questions").delete().eq("id", q.id);
    setBusyId(null);
    if (dbError) return setError(dbError.message);
    setRows((r) => r.filter((x) => x.id !== q.id));
    onDeleted?.(q.id);
  }

  const paperOptions = board ? configFor(board).papers : BOARDS.flatMap((b) => b.papers);
  const chapterOptions = topics.filter((t) => !board || t.board === board);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Recently added questions</h2>
        <p className="text-xs text-muted-foreground">Showing up to {LIMIT}, newest first</p>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Paste a source code from WhatsApp to find that exact question"
          aria-label="Search by source code"
          className={cx(inputClass, "pl-10")}
        />
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search the question text"
            aria-label="Search questions"
            className={cx(inputClass, "pl-10")}
          />
        </div>
        <select
          aria-label="Filter by board"
          value={board}
          onChange={(e) => {
            setBoard(e.target.value);
            setPaper("");
            setChapter("");
          }}
          className={cx(inputClass, "w-auto")}
        >
          <option value="">Both boards</option>
          {BOARDS.map((b) => (
            <option key={b.value} value={b.value}>
              {b.short}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by paper"
          value={paper}
          onChange={(e) => setPaper(e.target.value)}
          className={cx(inputClass, "w-auto")}
        >
          <option value="">All papers</option>
          {paperOptions.map((p) => (
            <option key={p.value} value={p.value}>
              {p.short}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by chapter"
          value={chapter}
          onChange={(e) => setChapter(e.target.value)}
          className={cx(inputClass, "w-auto max-w-full")}
        >
          <option value="">All chapters</option>
          {chapterOptions.map((t) => (
            <option key={t.id} value={t.id}>
              {board ? "" : `${configFor(t.board).short} · `}
              {t.chapter_number}. {t.title}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {rows === null ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
      ) : rows.length === 0 ? (
        <Card className="text-center text-sm text-muted-foreground">No questions match.</Card>
      ) : (
        <ul className="space-y-3">
          {rows.map((q) => {
            const source = q.year
              ? `${q.session ? sessionLabel(q.session) + " " : ""}${q.year}${q.variant ? ` · V${q.variant}` : ""}`
              : null;
            return (
              <li key={q.id}>
                <Card
                  className={cx(
                    "flex flex-col gap-4 p-4 sm:flex-row sm:items-center",
                    editingId === q.id && "ring-2 ring-primary"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                      <span className="rounded-full bg-accent px-2.5 py-1 text-accent-foreground">
                        {configFor(q.board).short} · {paperShort(q.paper)}
                      </span>
                      {q.topic && (
                        <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
                          {q.topic.chapter_number}. {q.topic.title}
                        </span>
                      )}
                      {source && (
                        <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">{source}</span>
                      )}
                      {!q.is_published && (
                        <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-amber-700 dark:text-amber-300">
                          Draft
                        </span>
                      )}
                      {q.video_url && (
                        <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">Video</span>
                      )}
                    </div>
                    <p className="mt-2 line-clamp-2 whitespace-pre-line text-sm leading-relaxed">{q.stem?.trim() || "Picture question (no text)"}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => onEdit(q)}
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-border px-4 text-sm font-medium transition hover:bg-muted"
                    >
                      <Pencil className="size-4" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(q)}
                      disabled={busyId === q.id}
                      className="inline-flex h-10 items-center gap-2 rounded-xl border border-border px-4 text-sm font-medium text-muted-foreground transition hover:border-red-500/50 hover:text-red-600 disabled:opacity-50"
                    >
                      <Trash2 className="size-4" /> Delete
                    </button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
