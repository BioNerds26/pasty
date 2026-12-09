import { useEffect, useRef, useState } from "react";
import { CircleCheck, LoaderCircle, Lock } from "lucide-react";

import { Field, FormError, inputClass } from "../AuthLayout";
import Card from "../Card";
import Toast, { useToast } from "../Toast";
import ImageUploader from "./ImageUploader";
import {
  buildPayload,
  emptyForm,
  fixedFormat,
  formFromQuestion,
  nextQuestionForm,
  uploadQuestionImage,
} from "../../lib/admin";
import { parsePoints } from "../../lib/markScheme";
import { BOARDS, configFor, getYouTubeId } from "../../lib/practice";
import { supabase } from "../../lib/supabase";
import { cx } from "../../lib/utils";

const textareaClass =
  "w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted-foreground/70 focus:border-ring focus:ring-2 focus:ring-ring/25";

function VideoPreview({ url }) {
  const [broken, setBroken] = useState(false);
  const id = getYouTubeId(url);
  useEffect(() => setBroken(false), [id]);

  if (!url.trim()) return null;
  if (!id) {
    return <p className="text-xs text-destructive">That doesn't look like a YouTube link or video ID.</p>;
  }
  return (
    <div className="flex items-center gap-3">
      {broken ? (
        <p className="text-xs text-destructive">
          No thumbnail found. The video may be private or deleted. Open it on YouTube to check.
        </p>
      ) : (
        <>
          <img
            src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
            alt="Video thumbnail"
            onError={() => setBroken(true)}
            className="h-20 w-36 rounded-lg border border-border object-cover"
          />
          <p className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
            <CircleCheck className="size-4" /> Video found
          </p>
        </>
      )}
    </div>
  );
}

function Check({ checked, onChange, children }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 accent-[var(--primary)]"
      />
      {children}
    </label>
  );
}

const DEFAULT_TICK_TABLE = {
  statementHeader: "Statement",
  columns: ["Tick (✓)"],
  onePerRow: false,
  scoringMode: "net_ticks",
  maxTicks: "",
  rows: [
    { text: "", correct: [] },
    { text: "", correct: [] },
    { text: "", correct: [] },
  ],
};

const DEFAULT_MATCHING = {
  leftHeader: "",
  rightHeader: "",
  left: ["", "", ""],
  right: ["", "", ""],
  correct: {},
};

function hydrateForm(raw) {
  return {
    ...raw,
    tickTable: {
      ...DEFAULT_TICK_TABLE,
      ...(raw?.tickTable ?? {}),
      columns:
        Array.isArray(raw?.tickTable?.columns) && raw.tickTable.columns.length > 0
          ? raw.tickTable.columns
          : [...DEFAULT_TICK_TABLE.columns],
      rows:
        Array.isArray(raw?.tickTable?.rows) && raw.tickTable.rows.length > 0
          ? raw.tickTable.rows.map((r) => ({
              text: String(r?.text ?? ""),
              correct: Array.isArray(r?.correct) ? r.correct : [],
            }))
          : DEFAULT_TICK_TABLE.rows.map((r) => ({ ...r, correct: [...r.correct] })),
    },
    matching: {
      ...DEFAULT_MATCHING,
      ...(raw?.matching ?? {}),
      left:
        Array.isArray(raw?.matching?.left) && raw.matching.left.length >= 2
          ? raw.matching.left.map((x) => String(x ?? ""))
          : [...DEFAULT_MATCHING.left],
      right:
        Array.isArray(raw?.matching?.right) && raw.matching.right.length >= 2
          ? raw.matching.right.map((x) => String(x ?? ""))
          : [...DEFAULT_MATCHING.right],
      correct:
        raw?.matching?.correct && typeof raw.matching.correct === "object"
          ? Object.fromEntries(
              Object.entries(raw.matching.correct).map(([k, v]) => [String(k), String(v)])
            )
          : {},
    },
  };
}

export default function QuestionForm({ editing, onSaved, onCancel }) {
  const [form, setForm] = useState(() => hydrateForm(emptyForm()));
  const [topics, setTopics] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [pasting, setPasting] = useState({ stemImages: 0, markSchemeImages: 0 });
  const [chain, setChain] = useState(0);
  const { toast, show, dismiss } = useToast();
  const top = useRef(null);

  const config = configFor(form.board);
  const mcq = form.format === "mcq";
  const tickTable = form.format === "tick_table";
  const matching = form.format === "matching";
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  useEffect(() => {
    if (!editing) return;
    setForm(hydrateForm(formFromQuestion(editing)));
    setError("");
    setChain(0);
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [editing]);

  useEffect(() => {
    let cancelled = false;
    setTopics([]);
    supabase
      .from("topics")
      .select("id, chapter_number, title")
      .eq("board", form.board)
      .is("parent_id", null)
      .order("chapter_number")
      .then(({ data }) => !cancelled && setTopics(data ?? []));
    return () => {
      cancelled = true;
    };
  }, [form.board]);

  function changeBoard(board) {
    setChain(0);
    setForm((f) =>
      hydrateForm({
        ...emptyForm(board),
        year: f.year,
        session: configFor(board).sessions.some((s) => s.value === f.session) ? f.session : "may_jun",
      })
    );
  }

  function changePaper(paper) {
    setForm((f) => ({ ...f, paper, format: fixedFormat(paper) ?? f.format }));
  }

  async function onPaste(e) {
    const items = [...(e.clipboardData?.items ?? [])];
    const hasText = items.some((i) => i.kind === "string" && i.type === "text/plain");
    const files = items
      .filter((i) => i.kind === "file" && i.type.startsWith("image/"))
      .map((i) => i.getAsFile())
      .filter(Boolean);
    if (files.length === 0 || hasText) return;
    e.preventDefault();

    const inMarkScheme = e.target.closest?.("[data-paste-target]")?.dataset.pasteTarget === "markScheme";
    const field = inMarkScheme && !mcq && !tickTable && !matching ? "markSchemeImages" : "stemImages";
    const board = form.board;

    setError("");
    setPasting((p) => ({ ...p, [field]: p[field] + files.length }));
    let added = 0;
    for (const file of files) {
      try {
        const url = await uploadQuestionImage(file, board);
        setForm((f) => ({ ...f, [field]: [...f[field], url] }));
        added += 1;
      } catch (err) {
        setError(`Picture not uploaded. ${err.message}`);
        show(`Picture not uploaded. ${err.message}`, "error");
      }
    }
    setPasting((p) => ({ ...p, [field]: p[field] - files.length }));
    if (added) show(added === 1 ? "Picture pasted and uploaded" : `${added} pictures pasted and uploaded`);
  }

  async function save(after) {
    if (saving) return;
    setError("");
    const { error: problem, payload } = buildPayload(form);
    if (problem) return setError(problem);

    setSaving(true);
    const { error: dbError } = editing
      ? await supabase.from("questions").update(payload).eq("id", editing.id)
      : await supabase.from("questions").insert(payload);
    setSaving(false);

    if (dbError) {
      setError(`The question was not saved. ${dbError.message}`);
      show("The question was not saved. See the message under the form.", "error");
      return;
    }

    if (editing) {
      setForm(hydrateForm(emptyForm(form.board)));
      setChain(0);
      show("Changes saved");
    } else if (after === "next") {
      const next = hydrateForm(nextQuestionForm(form));
      setForm(next);
      setChain((n) => n + 1);
      show(`Question saved! Ready for next${next.questionNumber ? ` (Q${next.questionNumber})` : ""}`);
      requestAnimationFrame(() => {
        top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        document.getElementById("q-stem")?.focus({ preventScroll: true });
      });
    } else {
      setForm(hydrateForm(emptyForm(form.board)));
      setChain(0);
      show("Question saved!");
    }
    onSaved();
  }

  function onSubmit(e) {
    e.preventDefault();
    save("done");
  }

  function onKeyDown(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !editing) {
      e.preventDefault();
      save("next");
    }
  }

  const tt = form.tickTable;
  const setTT = (patch) => set("tickTable", { ...tt, ...patch });
  const mt = form.matching;
  const setMT = (patch) => set("matching", { ...mt, ...patch });

  return (
    <Card className="p-5 sm:p-6">
      <div ref={top} className="scroll-mt-24" />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">
          {editing ? "Edit question" : "Add a question"}
        </h2>
        {editing && (
          <button
            type="button"
            onClick={() => {
              setForm(hydrateForm(emptyForm()));
              setError("");
              setChain(0);
              onCancel();
            }}
            className="text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Cancel editing
          </button>
        )}
      </div>

      <form onSubmit={onSubmit} onPaste={onPaste} onKeyDown={onKeyDown} className="space-y-6">
        {chain > 0 && !editing && (
          <p className="flex items-start gap-2 rounded-xl border border-primary/30 bg-accent px-4 py-3 text-sm text-accent-foreground">
            <Lock className="mt-0.5 size-4 shrink-0" />
            <span>
              {chain} saved in a row. Board, paper, chapter, year and session stay in place, and the question number
              goes up by one.
            </span>
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Exam board" id="q-board">
            <select id="q-board" value={form.board} onChange={(e) => changeBoard(e.target.value)} className={inputClass}>
              {BOARDS.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Paper" id="q-paper">
            <select id="q-paper" value={form.paper} onChange={(e) => changePaper(e.target.value)} className={inputClass}>
              {config.papers.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.short}
                  {fixedFormat(p.value) ? ` · ${p.name}` : ""}
                </option>
              ))}
            </select>
          </Field>

          {fixedFormat(form.paper) === "mcq" ? (
            <Field label="Question type" id="q-type">
              <input id="q-type" value="Multiple choice" disabled className={cx(inputClass, "opacity-70")} />
            </Field>
          ) : (
            <Field label="Question type" id="q-type" hint={fixedFormat(form.paper) ? undefined : "Edexcel papers can hold any type."}>
              <select id="q-type" value={form.format} onChange={(e) => set("format", e.target.value)} className={inputClass}>
                {!fixedFormat(form.paper) && <option value="mcq">Multiple choice</option>}
                <option value="written">Written</option>
                <option value="tick_table">Tick-box table (Auto-graded)</option>
                <option value="matching">Line matching (Auto-graded)</option>
              </select>
            </Field>
          )}

          <div className="sm:col-span-2 lg:col-span-3">
            <Field label="Chapter" id="q-topic">
              <select id="q-topic" value={form.topicId} onChange={(e) => set("topicId", e.target.value)} className={inputClass}>
                <option value="" disabled>
                  {topics.length ? "Choose a chapter" : "Loading chapters…"}
                </option>
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.chapter_number}. {t.title}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Year" id="q-year" hint="Blank if not from a past paper">
            <input
              id="q-year"
              type="number"
              inputMode="numeric"
              value={form.year}
              onChange={(e) => set("year", e.target.value)}
              placeholder="2024"
              className={inputClass}
            />
          </Field>
          <Field label="Session" id="q-session">
            <select
              id="q-session"
              value={form.session}
              onChange={(e) => set("session", e.target.value)}
              disabled={!form.year}
              className={cx(inputClass, !form.year && "opacity-60")}
            >
              {config.sessions.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          {config.hasVariants && (
            <Field label="Variant" id="q-variant">
              <select
                id="q-variant"
                value={form.variant}
                onChange={(e) => set("variant", e.target.value)}
                disabled={!form.year}
                className={cx(inputClass, !form.year && "opacity-60")}
              >
                <option value="">None</option>
                <option value="1">Variant 1</option>
                <option value="2">Variant 2</option>
                <option value="3">Variant 3</option>
              </select>
            </Field>
          )}
          <Field label="Question no." id="q-number">
            <input
              id="q-number"
              type="number"
              inputMode="numeric"
              value={form.questionNumber}
              onChange={(e) => set("questionNumber", e.target.value)}
              placeholder="1"
              className={inputClass}
            />
          </Field>
          <Field label="Part" id="q-sub" hint="Optional, e.g. (a)">
            <input id="q-sub" value={form.subLabel} onChange={(e) => set("subLabel", e.target.value)} placeholder="(a)" className={inputClass} />
          </Field>
        </div>

        <div className="space-y-4">
          <Field
            label="Question text"
            id="q-stem"
            hint={
              form.stemImages.length > 0
                ? "Optional. The picture already shows the question."
                : "Type it, or paste a screenshot of the question instead."
            }
          >
            <textarea
              id="q-stem"
              rows={5}
              value={form.stem}
              onChange={(e) => set("stem", e.target.value)}
              placeholder="Type the question exactly as printed"
              className={textareaClass}
            />
          </Field>
          <ImageUploader
            label="Diagram or picture of the question"
            hint="PNG, JPG, WEBP or GIF. Tip: take a screenshot (Win+Shift+S, or Cmd+Ctrl+Shift+4 on a Mac), click anywhere in this form and press Ctrl+V (Cmd+V) to paste it"
            urls={form.stemImages}
            onChange={(urls) => set("stemImages", urls)}
            board={form.board}
            pending={pasting.stemImages}
          />
        </div>

        {mcq ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {["A", "B", "C", "D"].map((key) => (
                <Field
                  key={key}
                  label={`Option ${key}`}
                  id={`q-opt-${key}`}
                  hint={form.stemImages.length > 0 && key === "A" ? "Leave all four empty if the picture shows the options" : undefined}
                >
                  <input
                    id={`q-opt-${key}`}
                    value={form.options[key]}
                    onChange={(e) => set("options", { ...form.options, [key]: e.target.value })}
                    className={inputClass}
                  />
                </Field>
              ))}
            </div>
            <Field label="Correct answer" id="q-correct">
              <div role="radiogroup" aria-label="Correct answer" className="flex gap-2">
                {["A", "B", "C", "D"].map((key) => (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={form.correct === key}
                    onClick={() => set("correct", key)}
                    className={cx(
                      "size-11 rounded-xl border text-sm font-semibold transition",
                      form.correct === key
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "border-border bg-background text-muted-foreground hover:border-primary/60"
                    )}
                  >
                    {key}
                  </button>
                ))}
              </div>
            </Field>
          </div>
        ) : tickTable ? (
          <div className="space-y-4 rounded-xl border border-border/60 bg-muted/20 p-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Max marks" id="q-marks">
                <input
                  id="q-marks"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={20}
                  value={form.maxMarks}
                  onChange={(e) => set("maxMarks", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Scoring rule" id="q-tick-mode">
                <select
                  id="q-tick-mode"
                  value={tt.scoringMode}
                  onChange={(e) => setTT({ scoringMode: e.target.value })}
                  className={inputClass}
                >
                  <option value="net_ticks">Cambridge (−1 per extra wrong tick)</option>
                  <option value="per_row">Per complete row</option>
                </select>
              </Field>
              <Field label="First column header" id="q-stmt-head">
                <input
                  id="q-stmt-head"
                  value={tt.statementHeader}
                  onChange={(e) => setTT({ statementHeader: e.target.value })}
                  placeholder="Statement"
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Check
                checked={tt.onePerRow}
                onChange={(v) => setTT({ onePerRow: v })}
              >
                Allow only 1 tick per row (for comparison columns)
              </Check>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setTT({
                      columns: [...tt.columns, `Column ${tt.columns.length + 1}`],
                    })
                  }
                  className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  + Add Column
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTT({
                      rows: [...tt.rows, { text: "", correct: [] }],
                    })
                  }
                  className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                >
                  + Add Row
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50">
                    <th className="p-2 text-left text-xs font-semibold">Row statement</th>
                    {tt.columns.map((col, cIdx) => (
                      <th key={cIdx} className="w-36 border-l border-border p-2 text-center">
                        <div className="flex items-center gap-1">
                          <input
                            value={col}
                            onChange={(e) => {
                              const cols = [...tt.columns];
                              cols[cIdx] = e.target.value;
                              setTT({ columns: cols });
                            }}
                            className="w-full rounded border border-input bg-background px-2 py-1 text-center text-xs font-semibold"
                          />
                          {tt.columns.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const cols = tt.columns.filter((_, i) => i !== cIdx);
                                const rows = tt.rows.map((r) => ({
                                  ...r,
                                  correct: r.correct
                                    .filter((i) => i !== cIdx)
                                    .map((i) => (i > cIdx ? i - 1 : i)),
                                }));
                                setTT({ columns: cols, rows });
                              }}
                              className="px-1 text-xs text-destructive"
                              title="Remove column"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </th>
                    ))}
                    <th className="w-10 border-l border-border p-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {tt.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      <td className="p-2">
                        <input
                          value={row.text}
                          onChange={(e) => {
                            const rows = [...tt.rows];
                            rows[rIdx] = { ...rows[rIdx], text: e.target.value };
                            setTT({ rows });
                          }}
                          placeholder={`Statement ${rIdx + 1}`}
                          className="w-full rounded-lg border border-input bg-background px-3 py-1.5 text-sm"
                        />
                      </td>
                      {tt.columns.map((_, cIdx) => {
                        const checked = row.correct.includes(cIdx);
                        return (
                          <td key={cIdx} className="border-l border-border p-2 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const rows = [...tt.rows];
                                const cur = rows[rIdx].correct;
                                const next = checked
                                  ? cur.filter((i) => i !== cIdx)
                                  : tt.onePerRow
                                    ? [cIdx]
                                    : [...cur, cIdx];
                                rows[rIdx] = { ...rows[rIdx], correct: next };
                                setTT({ rows });
                              }}
                              className="size-5 cursor-pointer accent-emerald-600"
                            />
                          </td>
                        );
                      })}
                      <td className="border-l border-border p-2 text-center">
                        {tt.rows.length > 2 && (
                          <button
                            type="button"
                            onClick={() =>
                              setTT({
                                rows: tt.rows.filter((_, i) => i !== rIdx),
                              })
                            }
                            className="text-xs text-destructive hover:underline"
                            title="Remove row"
                          >
                            ✕
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : matching ? (
          <div className="space-y-4 rounded-xl border border-border/60 bg-muted/20 p-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Max marks" id="q-marks">
                <input
                  id="q-marks"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={20}
                  value={form.maxMarks}
                  onChange={(e) => set("maxMarks", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Left column header (optional)" id="q-match-left-head">
                <input
                  id="q-match-left-head"
                  value={mt.leftHeader}
                  onChange={(e) => setMT({ leftHeader: e.target.value })}
                  placeholder="e.g. Organism"
                  className={inputClass}
                />
              </Field>
              <Field label="Right column header (optional)" id="q-match-right-head">
                <input
                  id="q-match-right-head"
                  value={mt.rightHeader}
                  onChange={(e) => setMT({ rightHeader: e.target.value })}
                  placeholder="e.g. Group"
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2.5 rounded-xl border border-border bg-card p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Left items &amp; correct match
                  </span>
                  <button
                    type="button"
                    onClick={() => setMT({ left: [...mt.left, ""] })}
                    className="rounded-lg bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground"
                  >
                    + Add Left Item
                  </button>
                </div>

                <div className="space-y-2">
                  {mt.left.map((item, lIdx) => (
                    <div key={lIdx} className="flex flex-wrap items-center gap-2 rounded-lg border border-border/60 bg-background p-2">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-xs font-semibold">
                        {lIdx + 1}
                      </span>
                      <input
                        value={item}
                        onChange={(e) => {
                          const left = [...mt.left];
                          left[lIdx] = e.target.value;
                          setMT({ left });
                        }}
                        placeholder={`Left item ${lIdx + 1}`}
                        className="min-w-36 flex-1 rounded-lg border border-input bg-background px-2.5 py-1.5 text-sm"
                      />
                      <select
                        aria-label={`Correct match for left item ${lIdx + 1}`}
                        value={mt.correct?.[String(lIdx)] ?? ""}
                        onChange={(e) =>
                          setMT({
                            correct: { ...mt.correct, [String(lIdx)]: e.target.value },
                          })
                        }
                        className="max-w-44 rounded-lg border border-input bg-background px-2 py-1.5 text-xs font-medium"
                      >
                        <option value="">— Match —</option>
                        {mt.right.map((rText, rIdx) => {
                          const letter = String.fromCharCode(65 + rIdx);
                          const preview = rText.trim()
                            ? `${letter}: ${rText.trim().slice(0, 28)}${rText.trim().length > 28 ? "…" : ""}`
                            : `${letter}: (empty)`;
                          return (
                            <option key={rIdx} value={String(rIdx)}>
                              {preview}
                            </option>
                          );
                        })}
                      </select>
                      {mt.left.length > 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            const left = mt.left.filter((_, i) => i !== lIdx);
                            const nextCorrect = {};
                            Object.entries(mt.correct ?? {}).forEach(([k, v]) => {
                              const idx = Number(k);
                              if (idx < lIdx) nextCorrect[String(idx)] = v;
                              else if (idx > lIdx) nextCorrect[String(idx - 1)] = v;
                            });
                            setMT({ left, correct: nextCorrect });
                          }}
                          className="px-1 text-xs text-destructive hover:underline"
                          title="Remove left item"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 rounded-xl border border-border bg-card p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Right items (targets / extra distractors)
                  </span>
                  <button
                    type="button"
                    onClick={() => setMT({ right: [...mt.right, ""] })}
                    className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted"
                  >
                    + Add Right Item
                  </button>
                </div>

                <div className="space-y-2">
                  {mt.right.map((item, rIdx) => (
                    <div key={rIdx} className="flex items-center gap-2 rounded-lg border border-border/60 bg-background p-2">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-accent text-xs font-semibold text-accent-foreground">
                        {String.fromCharCode(65 + rIdx)}
                      </span>
                      <input
                        value={item}
                        onChange={(e) => {
                          const right = [...mt.right];
                          right[rIdx] = e.target.value;
                          setMT({ right });
                        }}
                        placeholder={`Right item ${String.fromCharCode(65 + rIdx)}`}
                        className="flex-1 rounded-lg border border-input bg-background px-2.5 py-1.5 text-sm"
                      />
                      {mt.right.length > 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            const right = mt.right.filter((_, i) => i !== rIdx);
                            const nextCorrect = {};
                            Object.entries(mt.correct ?? {}).forEach(([k, v]) => {
                              if (v === "" || v == null) return;
                              const target = Number(v);
                              if (target < rIdx) nextCorrect[k] = String(target);
                              else if (target > rIdx) nextCorrect[k] = String(target - 1);
                            });
                            setMT({ right, correct: nextCorrect });
                          }}
                          className="px-1 text-xs text-destructive hover:underline"
                          title="Remove right item"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4" data-paste-target="markScheme">
            <div className="max-w-40">
              <Field label="Max marks" id="q-marks" hint="e.g. 3, 4 or 6">
                <input
                  id="q-marks"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={30}
                  value={form.maxMarks}
                  onChange={(e) => set("maxMarks", e.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>
            <Field
              label="Mark Scheme Points (one point per line)"
              id="q-ms"
              hint="Each line becomes a tick box worth 1 mark. Wrap key words in **double stars** or [square brackets] to highlight them for students."
            >
              <textarea
                id="q-ms"
                rows={7}
                value={form.markScheme}
                onChange={(e) => set("markScheme", e.target.value)}
                placeholder={
                  "Fewer trees means less **photosynthesis**\nTrees that are burned release carbon dioxide ([combustion])\nDecomposers **respire** and release carbon dioxide"
                }
                className={textareaClass}
              />
            </Field>
            <p className="text-xs text-muted-foreground">
              {parsePoints(form.markScheme).length} {parsePoints(form.markScheme).length === 1 ? "point" : "points"}
              {" · students can award up to "}
              {Number(form.maxMarks) || 0} {Number(form.maxMarks) === 1 ? "mark" : "marks"}
              {parsePoints(form.markScheme).length === 0 &&
                ". With no points, students get the older plain scoring buttons."}
            </p>
            <ImageUploader
              label="Mark scheme picture (optional)"
              hint="PNG, JPG, WEBP or GIF. Paste with the cursor in this section to add it here"
              urls={form.markSchemeImages}
              onChange={(urls) => set("markSchemeImages", urls)}
              board={form.board}
              pending={pasting.markSchemeImages}
            />
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={mcq || tickTable || matching ? "Explanation (shown after answering)" : "Examiner notes (optional)"}
            id="q-notes"
          >
            <textarea id="q-notes" rows={3} value={form.examinerNotes} onChange={(e) => set("examinerNotes", e.target.value)} className={textareaClass} />
          </Field>
          <Field label="Hint (optional)" id="q-hint">
            <textarea id="q-hint" rows={3} value={form.hint} onChange={(e) => set("hint", e.target.value)} className={textareaClass} />
          </Field>
        </div>

        <div className="space-y-2">
          <Field label="YouTube video explanation" id="q-video" hint="Paste a YouTube link. A thumbnail appears if it works.">
            <input
              id="q-video"
              type="url"
              value={form.videoUrl}
              onChange={(e) => set("videoUrl", e.target.value)}
              placeholder="https://www.youtube.com/watch?v=…"
              className={inputClass}
            />
          </Field>
          <VideoPreview url={form.videoUrl} />
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Check checked={form.isPublished} onChange={(v) => set("isPublished", v)}>
            Published (students can see it)
          </Check>
          <Check checked={form.isFree} onChange={(v) => set("isFree", v)}>
            Free for everyone (even outside Chapter 1)
          </Check>
        </div>

        <FormError message={error} />

        <div className="flex flex-wrap items-center gap-3">
          {editing ? (
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90 disabled:opacity-60"
            >
              {saving && <LoaderCircle className="size-4 animate-spin" />}
              Save changes
            </button>
          ) : (
            <>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-6 text-sm font-semibold transition hover:bg-muted disabled:opacity-60"
              >
                Save Question
              </button>
              <button
                type="button"
                onClick={() => save("next")}
                disabled={saving}
                title="Ctrl+Enter (Cmd+Enter on a Mac)"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90 disabled:opacity-60"
              >
                {saving && <LoaderCircle className="size-4 animate-spin" />}
                Save &amp; Add Next
              </button>
              <span className="text-xs text-muted-foreground">Ctrl+Enter = Save &amp; Add Next</span>
            </>
          )}
        </div>
      </form>
      <Toast toast={toast} onClose={dismiss} />
    </Card>
  );
}import { useEffect, useRef, useState } from "react";
import { CircleCheck, LoaderCircle, Lock } from "lucide-react";

import { Field, FormError, inputClass } from "../AuthLayout";
import Card from "../Card";
import Toast, { useToast } from "../Toast";
import ImageUploader from "./ImageUploader";
import {
  buildPayload,
  emptyForm,
  fixedFormat,
  formFromQuestion,
  nextQuestionForm,
  uploadQuestionImage,
} from "../../lib/admin";
import { parsePoints } from "../../lib/markScheme";
import { BOARDS, configFor, getYouTubeId } from "../../lib/practice";
import { supabase } from "../../lib/supabase";
import { cx } from "../../lib/utils";

const textareaClass =
  "w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted-foreground/70 focus:border-ring focus:ring-2 focus:ring-ring/25";

function VideoPreview({ url }) {
  const [broken, setBroken] = useState(false);
  const id = getYouTubeId(url);
  useEffect(() => setBroken(false), [id]);

  if (!url.trim()) return null;
  if (!id) {
    return <p className="text-xs text-destructive">That doesn't look like a YouTube link or video ID.</p>;
  }
  return (
    <div className="flex items-center gap-3">
      {broken ? (
        <p className="text-xs text-destructive">
          No thumbnail found. The video may be private or deleted. Open it on YouTube to check.
        </p>
      ) : (
        <>
          <img
            src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
            alt="Video thumbnail"
            onError={() => setBroken(true)}
            className="h-20 w-36 rounded-lg border border-border object-cover"
          />
          <p className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
            <CircleCheck className="size-4" /> Video found
          </p>
        </>
      )}
    </div>
  );
}

function Check({ checked, onChange, children }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 accent-[var(--primary)]"
      />
      {children}
    </label>
  );
}

const DEFAULT_TICK_TABLE = {
  statementHeader: "Statement",
  columns: ["Tick (✓)"],
  onePerRow: false,
  scoringMode: "net_ticks",
  maxTicks: "",
  rows: [
    { text: "", correct: [] },
    { text: "", correct: [] },
    { text: "", correct: [] },
  ],
};

function hydrateForm(raw) {
  return {
    ...raw,
    tickTable: {
      ...DEFAULT_TICK_TABLE,
      ...(raw?.tickTable ?? {}),
      columns:
        Array.isArray(raw?.tickTable?.columns) && raw.tickTable.columns.length > 0
          ? raw.tickTable.columns
          : [...DEFAULT_TICK_TABLE.columns],
      rows:
        Array.isArray(raw?.tickTable?.rows) && raw.tickTable.rows.length > 0
          ? raw.tickTable.rows.map((r) => ({
              text: String(r?.text ?? ""),
              correct: Array.isArray(r?.correct) ? r.correct : [],
            }))
          : DEFAULT_TICK_TABLE.rows.map((r) => ({ ...r, correct: [...r.correct] })),
    },
  };
}

export default function QuestionForm({ editing, onSaved, onCancel }) {
  const [form, setForm] = useState(() => hydrateForm(emptyForm()));
  const [topics, setTopics] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [pasting, setPasting] = useState({ stemImages: 0, markSchemeImages: 0 });
  const [chain, setChain] = useState(0);
  const { toast, show, dismiss } = useToast();
  const top = useRef(null);

  const config = configFor(form.board);
  const mcq = form.format === "mcq";
  const tickTable = form.format === "tick_table";
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  useEffect(() => {
    if (!editing) return;
    setForm(hydrateForm(formFromQuestion(editing)));
    setError("");
    setChain(0);
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [editing]);

  useEffect(() => {
    let cancelled = false;
    setTopics([]);
    supabase
      .from("topics")
      .select("id, chapter_number, title")
      .eq("board", form.board)
      .is("parent_id", null)
      .order("chapter_number")
      .then(({ data }) => !cancelled && setTopics(data ?? []));
    return () => {
      cancelled = true;
    };
  }, [form.board]);

  function changeBoard(board) {
    setChain(0);
    setForm((f) =>
      hydrateForm({
        ...emptyForm(board),
        year: f.year,
        session: configFor(board).sessions.some((s) => s.value === f.session) ? f.session : "may_jun",
      })
    );
  }

  function changePaper(paper) {
    setForm((f) => ({ ...f, paper, format: fixedFormat(paper) ?? f.format }));
  }

  async function onPaste(e) {
    const items = [...(e.clipboardData?.items ?? [])];
    const hasText = items.some((i) => i.kind === "string" && i.type === "text/plain");
    const files = items
      .filter((i) => i.kind === "file" && i.type.startsWith("image/"))
      .map((i) => i.getAsFile())
      .filter(Boolean);
    if (files.length === 0 || hasText) return;
    e.preventDefault();

    const inMarkScheme = e.target.closest?.("[data-paste-target]")?.dataset.pasteTarget === "markScheme";
    const field = inMarkScheme && !mcq && !tickTable ? "markSchemeImages" : "stemImages";
    const board = form.board;

    setError("");
    setPasting((p) => ({ ...p, [field]: p[field] + files.length }));
    let added = 0;
    for (const file of files) {
      try {
        const url = await uploadQuestionImage(file, board);
        setForm((f) => ({ ...f, [field]: [...f[field], url] }));
        added += 1;
      } catch (err) {
        setError(`Picture not uploaded. ${err.message}`);
        show(`Picture not uploaded. ${err.message}`, "error");
      }
    }
    setPasting((p) => ({ ...p, [field]: p[field] - files.length }));
    if (added) show(added === 1 ? "Picture pasted and uploaded" : `${added} pictures pasted and uploaded`);
  }

  async function save(after) {
    if (saving) return;
    setError("");
    const { error: problem, payload } = buildPayload(form);
    if (problem) return setError(problem);

    setSaving(true);
    const { error: dbError } = editing
      ? await supabase.from("questions").update(payload).eq("id", editing.id)
      : await supabase.from("questions").insert(payload);
    setSaving(false);

    if (dbError) {
      setError(`The question was not saved. ${dbError.message}`);
      show("The question was not saved. See the message under the form.", "error");
      return;
    }

    if (editing) {
      setForm(hydrateForm(emptyForm(form.board)));
      setChain(0);
      show("Changes saved");
    } else if (after === "next") {
      const next = hydrateForm(nextQuestionForm(form));
      setForm(next);
      setChain((n) => n + 1);
      show(`Question saved! Ready for next${next.questionNumber ? ` (Q${next.questionNumber})` : ""}`);
      requestAnimationFrame(() => {
        top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        document.getElementById("q-stem")?.focus({ preventScroll: true });
      });
    } else {
      setForm(hydrateForm(emptyForm(form.board)));
      setChain(0);
      show("Question saved!");
    }
    onSaved();
  }

  function onSubmit(e) {
    e.preventDefault();
    save("done");
  }

  function onKeyDown(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !editing) {
      e.preventDefault();
      save("next");
    }
  }

  const tt = form.tickTable;
  const setTT = (patch) => set("tickTable", { ...tt, ...patch });

  return (
    <Card className="p-5 sm:p-6">
      <div ref={top} className="scroll-mt-24" />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">
          {editing ? "Edit question" : "Add a question"}
        </h2>
        {editing && (
          <button
            type="button"
            onClick={() => {
              setForm(hydrateForm(emptyForm()));
              setError("");
              setChain(0);
              onCancel();
            }}
            className="text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Cancel editing
          </button>
        )}
      </div>

      <form onSubmit={onSubmit} onPaste={onPaste} onKeyDown={onKeyDown} className="space-y-6">
        {chain > 0 && !editing && (
          <p className="flex items-start gap-2 rounded-xl border border-primary/30 bg-accent px-4 py-3 text-sm text-accent-foreground">
            <Lock className="mt-0.5 size-4 shrink-0" />
            <span>
              {chain} saved in a row. Board, paper, chapter, year and session stay in place, and the question number
              goes up by one.
            </span>
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Exam board" id="q-board">
            <select id="q-board" value={form.board} onChange={(e) => changeBoard(e.target.value)} className={inputClass}>
              {BOARDS.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Paper" id="q-paper">
            <select id="q-paper" value={form.paper} onChange={(e) => changePaper(e.target.value)} className={inputClass}>
              {config.papers.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.short}
                  {fixedFormat(p.value) ? ` · ${p.name}` : ""}
                </option>
              ))}
            </select>
          </Field>

          {fixedFormat(form.paper) === "mcq" ? (
            <Field label="Question type" id="q-type">
              <input id="q-type" value="Multiple choice" disabled className={cx(inputClass, "opacity-70")} />
            </Field>
          ) : (
            <Field
              label="Question type"
              id="q-type"
              hint={fixedFormat(form.paper) ? undefined : "Edexcel papers can hold any type."}
            >
              <select id="q-type" value={form.format} onChange={(e) => set("format", e.target.value)} className={inputClass}>
                {!fixedFormat(form.paper) && <option value="mcq">Multiple choice</option>}
                <option value="written">Written</option>
                <option value="tick_table">Tick-box table (Auto-graded)</option>
              </select>
            </Field>
          )}

          <div className="sm:col-span-2 lg:col-span-3">
            <Field label="Chapter" id="q-topic">
              <select id="q-topic" value={form.topicId} onChange={(e) => set("topicId", e.target.value)} className={inputClass}>
                <option value="" disabled>
                  {topics.length ? "Choose a chapter" : "Loading chapters…"}
                </option>
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.chapter_number}. {t.title}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Year" id="q-year" hint="Blank if not from a past paper">
            <input
              id="q-year"
              type="number"
              inputMode="numeric"
              value={form.year}
              onChange={(e) => set("year", e.target.value)}
              placeholder="2024"
              className={inputClass}
            />
          </Field>
          <Field label="Session" id="q-session">
            <select
              id="q-session"
              value={form.session}
              onChange={(e) => set("session", e.target.value)}
              disabled={!form.year}
              className={cx(inputClass, !form.year && "opacity-60")}
            >
              {config.sessions.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          {config.hasVariants && (
            <Field label="Variant" id="q-variant">
              <select
                id="q-variant"
                value={form.variant}
                onChange={(e) => set("variant", e.target.value)}
                disabled={!form.year}
                className={cx(inputClass, !form.year && "opacity-60")}
              >
                <option value="">None</option>
                <option value="1">Variant 1</option>
                <option value="2">Variant 2</option>
                <option value="3">Variant 3</option>
              </select>
            </Field>
          )}
          <Field label="Question no." id="q-number">
            <input
              id="q-number"
              type="number"
              inputMode="numeric"
              value={form.questionNumber}
              onChange={(e) => set("questionNumber", e.target.value)}
              placeholder="1"
              className={inputClass}
            />
          </Field>
          <Field label="Part" id="q-sub" hint="Optional, e.g. (a)">
            <input id="q-sub" value={form.subLabel} onChange={(e) => set("subLabel", e.target.value)} placeholder="(a)" className={inputClass} />
          </Field>
        </div>

        <div className="space-y-4">
          <Field
            label="Question text"
            id="q-stem"
            hint={
              form.stemImages.length > 0
                ? "Optional. The picture already shows the question."
                : "Type it, or paste a screenshot of the question instead."
            }
          >
            <textarea
              id="q-stem"
              rows={5}
              value={form.stem}
              onChange={(e) => set("stem", e.target.value)}
              placeholder="Type the question exactly as printed"
              className={textareaClass}
            />
          </Field>
          <ImageUploader
            label="Diagram or picture of the question"
            hint="PNG, JPG, WEBP or GIF. Tip: take a screenshot (Win+Shift+S, or Cmd+Ctrl+Shift+4 on a Mac), click anywhere in this form and press Ctrl+V (Cmd+V) to paste it"
            urls={form.stemImages}
            onChange={(urls) => set("stemImages", urls)}
            board={form.board}
            pending={pasting.stemImages}
          />
        </div>

        {mcq ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {["A", "B", "C", "D"].map((key) => (
                <Field
                  key={key}
                  label={`Option ${key}`}
                  id={`q-opt-${key}`}
                  hint={form.stemImages.length > 0 && key === "A" ? "Leave all four empty if the picture shows the options" : undefined}
                >
                  <input
                    id={`q-opt-${key}`}
                    value={form.options[key]}
                    onChange={(e) => set("options", { ...form.options, [key]: e.target.value })}
                    className={inputClass}
                  />
                </Field>
              ))}
            </div>
            <Field label="Correct answer" id="q-correct">
              <div role="radiogroup" aria-label="Correct answer" className="flex gap-2">
                {["A", "B", "C", "D"].map((key) => (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={form.correct === key}
                    onClick={() => set("correct", key)}
                    className={cx(
                      "size-11 rounded-xl border text-sm font-semibold transition",
                      form.correct === key
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "border-border bg-background text-muted-foreground hover:border-primary/60"
                    )}
                  >
                    {key}
                  </button>
                ))}
              </div>
            </Field>
          </div>
        ) : tickTable ? (
          <div className="space-y-4 rounded-xl border border-border/60 bg-muted/20 p-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Max marks" id="q-marks">
                <input
                  id="q-marks"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={20}
                  value={form.maxMarks}
                  onChange={(e) => set("maxMarks", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Scoring rule" id="q-tick-mode">
                <select
                  id="q-tick-mode"
                  value={tt.scoringMode}
                  onChange={(e) => setTT({ scoringMode: e.target.value })}
                  className={inputClass}
                >
                  <option value="net_ticks">Cambridge (−1 per extra wrong tick)</option>
                  <option value="per_row">Per complete row</option>
                </select>
              </Field>
              <Field label="First column header" id="q-stmt-head">
                <input
                  id="q-stmt-head"
                  value={tt.statementHeader}
                  onChange={(e) => setTT({ statementHeader: e.target.value })}
                  placeholder="Statement"
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Check checked={tt.onePerRow} onChange={(v) => setTT({ onePerRow: v })}>
                Allow only 1 tick per row (for comparison columns)
              </Check>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setTT({
                      columns: [...tt.columns, `Column ${tt.columns.length + 1}`],
                    })
                  }
                  className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  + Add Column
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTT({
                      rows: [...tt.rows, { text: "", correct: [] }],
                    })
                  }
                  className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                >
                  + Add Row
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50">
                    <th className="p-2 text-left text-xs font-semibold">Row statement</th>
                    {tt.columns.map((col, cIdx) => (
                      <th key={cIdx} className="w-36 border-l border-border p-2 text-center">
                        <div className="flex items-center gap-1">
                          <input
                            value={col}
                            onChange={(e) => {
                              const cols = [...tt.columns];
                              cols[cIdx] = e.target.value;
                              setTT({ columns: cols });
                            }}
                            className="w-full rounded border border-input bg-background px-2 py-1 text-center text-xs font-semibold"
                          />
                          {tt.columns.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const cols = tt.columns.filter((_, i) => i !== cIdx);
                                const rows = tt.rows.map((r) => ({
                                  ...r,
                                  correct: r.correct
                                    .filter((i) => i !== cIdx)
                                    .map((i) => (i > cIdx ? i - 1 : i)),
                                }));
                                setTT({ columns: cols, rows });
                              }}
                              className="px-1 text-xs text-destructive"
                              title="Remove column"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </th>
                    ))}
                    <th className="w-10 border-l border-border p-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {tt.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      <td className="p-2">
                        <input
                          value={row.text}
                          onChange={(e) => {
                            const rows = [...tt.rows];
                            rows[rIdx] = { ...rows[rIdx], text: e.target.value };
                            setTT({ rows });
                          }}
                          placeholder={`Statement ${rIdx + 1}`}
                          className="w-full rounded-lg border border-input bg-background px-3 py-1.5 text-sm"
                        />
                      </td>
                      {tt.columns.map((_, cIdx) => {
                        const checked = row.correct.includes(cIdx);
                        return (
                          <td key={cIdx} className="border-l border-border p-2 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const rows = [...tt.rows];
                                const cur = rows[rIdx].correct;
                                const next = checked
                                  ? cur.filter((i) => i !== cIdx)
                                  : tt.onePerRow
                                    ? [cIdx]
                                    : [...cur, cIdx];
                                rows[rIdx] = { ...rows[rIdx], correct: next };
                                setTT({ rows });
                              }}
                              className="size-5 cursor-pointer accent-emerald-600"
                            />
                          </td>
                        );
                      })}
                      <td className="border-l border-border p-2 text-center">
                        {tt.rows.length > 2 && (
                          <button
                            type="button"
                            onClick={() =>
                              setTT({
                                rows: tt.rows.filter((_, i) => i !== rIdx),
                              })
                            }
                            className="text-xs text-destructive hover:underline"
                            title="Remove row"
                          >
                            ✕
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="space-y-4" data-paste-target="markScheme">
            <div className="max-w-40">
              <Field label="Max marks" id="q-marks" hint="e.g. 3, 4 or 6">
                <input
                  id="q-marks"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={30}
                  value={form.maxMarks}
                  onChange={(e) => set("maxMarks", e.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>
            <Field
              label="Mark Scheme Points (one point per line)"
              id="q-ms"
              hint="Each line becomes a tick box worth 1 mark. Wrap key words in **double stars** or [square brackets] to highlight them for students."
            >
              <textarea
                id="q-ms"
                rows={7}
                value={form.markScheme}
                onChange={(e) => set("markScheme", e.target.value)}
                placeholder={
                  "Fewer trees means less **photosynthesis**\nTrees that are burned release carbon dioxide ([combustion])\nDecomposers **respire** and release carbon dioxide"
                }
                className={textareaClass}
              />
            </Field>
            <p className="text-xs text-muted-foreground">
              {parsePoints(form.markScheme).length} {parsePoints(form.markScheme).length === 1 ? "point" : "points"}
              {" · students can award up to "}
              {Number(form.maxMarks) || 0} {Number(form.maxMarks) === 1 ? "mark" : "marks"}
              {parsePoints(form.markScheme).length === 0 &&
                ". With no points, students get the older plain scoring buttons."}
            </p>
            <ImageUploader
              label="Mark scheme picture (optional)"
              hint="PNG, JPG, WEBP or GIF. Paste with the cursor in this section to add it here"
              urls={form.markSchemeImages}
              onChange={(urls) => set("markSchemeImages", urls)}
              board={form.board}
              pending={pasting.markSchemeImages}
            />
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={mcq || tickTable ? "Explanation (shown after answering)" : "Examiner notes (optional)"}
            id="q-notes"
          >
            <textarea id="q-notes" rows={3} value={form.examinerNotes} onChange={(e) => set("examinerNotes", e.target.value)} className={textareaClass} />
          </Field>
          <Field label="Hint (optional)" id="q-hint">
            <textarea id="q-hint" rows={3} value={form.hint} onChange={(e) => set("hint", e.target.value)} className={textareaClass} />
          </Field>
        </div>

        <div className="space-y-2">
          <Field label="YouTube video explanation" id="q-video" hint="Paste a YouTube link. A thumbnail appears if it works.">
            <input
              id="q-video"
              type="url"
              value={form.videoUrl}
              onChange={(e) => set("videoUrl", e.target.value)}
              placeholder="https://www.youtube.com/watch?v=…"
              className={inputClass}
            />
          </Field>
          <VideoPreview url={form.videoUrl} />
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Check checked={form.isPublished} onChange={(v) => set("isPublished", v)}>
            Published (students can see it)
          </Check>
          <Check checked={form.isFree} onChange={(v) => set("isFree", v)}>
            Free for everyone (even outside Chapter 1)
          </Check>
        </div>

        <FormError message={error} />

        <div className="flex flex-wrap items-center gap-3">
          {editing ? (
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90 disabled:opacity-60"
            >
              {saving && <LoaderCircle className="size-4 animate-spin" />}
              Save changes
            </button>
          ) : (
            <>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-6 text-sm font-semibold transition hover:bg-muted disabled:opacity-60"
              >
                Save Question
              </button>
              <button
                type="button"
                onClick={() => save("next")}
                disabled={saving}
                title="Ctrl+Enter (Cmd+Enter on a Mac)"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90 disabled:opacity-60"
              >
                {saving && <LoaderCircle className="size-4 animate-spin" />}
                Save &amp; Add Next
              </button>
              <span className="text-xs text-muted-foreground">Ctrl+Enter = Save &amp; Add Next</span>
            </>
          )}
        </div>
      </form>
      <Toast toast={toast} onClose={dismiss} />
    </Card>
  );
}
