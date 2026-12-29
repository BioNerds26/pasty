import { useEffect, useMemo, useRef, useState } from "react";
import { CircleCheck, CircleX, Download, FileUp, ImageIcon, LoaderCircle } from "lucide-react";

import Modal from "../Modal";
import { describeRow, parseInput, templateCsv, templateJson, validateRows } from "../../lib/bulk";
import { configFor } from "../../lib/practice";
import { supabase } from "../../lib/supabase";

const button =
  "inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-medium transition hover:bg-muted disabled:opacity-60";

function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// "Import Bulk Questions": pick a file (or paste), check every row in a preview, then insert the good rows in one go.
export default function BulkImportModal({ open, onClose, onImported }) {
  const fileInput = useRef(null);
  const [topics, setTopics] = useState([]);
  const [topicsError, setTopicsError] = useState("");
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [results, setResults] = useState(null); // null = not checked yet
  const [problem, setProblem] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [imported, setImported] = useState(null); // number saved

  // Chapters of both boards, so rows can be matched to them
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    supabase
      .from("topics")
      .select("id, board, chapter_number, title")
      .is("parent_id", null)
      .order("chapter_number")
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setTopicsError(`Chapters could not be loaded. ${error.message}`);
        else {
          setTopics(data ?? []);
          setTopicsError("");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  function reset() {
    setText("");
    setFileName("");
    setResults(null);
    setProblem("");
    setImportError("");
    setImported(null);
  }

  function close() {
    if (importing) return;
    reset();
    onClose();
  }

  // The first chapter of each board, so the downloaded sample imports exactly as it is
  const sampleIds = useMemo(() => {
    const ids = {};
    for (const t of topics) if (!(t.board in ids)) ids[t.board] = t.id;
    return ids;
  }, [topics]);

  async function onFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setProblem("That file is too big. Split it into smaller files (under 2 MB each).");
    try {
      setText(await file.text());
      setFileName(file.name);
      setResults(null);
      setProblem("");
      setImportError("");
    } catch {
      setProblem("That file could not be read.");
    }
  }

  function check() {
    setImportError("");
    if (topicsError || topics.length === 0) {
      return setProblem(topicsError || "Chapters are still loading. Try again in a moment.");
    }
    const parsed = parseInput(text);
    if (parsed.error) {
      setResults(null);
      return setProblem(parsed.error);
    }
    setProblem("");
    setResults(validateRows(parsed.rows, topics));
  }

  const good = results?.filter((r) => r.payload) ?? [];
  const bad = results?.filter((r) => !r.payload) ?? [];

  async function runImport() {
    if (good.length === 0 || importing) return;
    setImporting(true);
    setImportError("");
    // ONE request for all rows: either every row is saved or none is
    const { error } = await supabase.from("questions").insert(good.map((r) => r.payload));
    setImporting(false);
    if (error) {
      setImportError(`Nothing was imported. ${error.message}`);
      return;
    }
    setImported(good.length);
    onImported?.(good.length);
  }

  return (
    <Modal open={open} onClose={close} title="Import Bulk Questions (JSON / CSV)" maxWidth="max-w-5xl">
      {imported != null ? (
        <div className="space-y-4 py-4 text-center">
          <CircleCheck className="mx-auto size-10 text-emerald-500" />
          <p className="text-lg font-semibold">
            {imported} question{imported === 1 ? "" : "s"} imported
          </p>
          {bad.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {bad.length} row{bad.length === 1 ? " was" : "s were"} skipped because of problems. Fix them in your file
              and import that file again with only those rows.
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            Pictures cannot be uploaded in bulk. To add one, open the question with Edit (or paste a screenshot into it).
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button type="button" onClick={reset} className={button}>
              Import another file
            </button>
            <button
              type="button"
              onClick={close}
              className="inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* 1. templates */}
          <section className="space-y-2">
            <h3 className="text-sm font-semibold">1. Download a template</h3>
            <p className="text-sm text-muted-foreground">
              Fill it in with Excel, Google Sheets or a text editor. It has three sample rows (delete them before
              importing your own).
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button} onClick={() => download("pasty-questions-template.json", templateJson(sampleIds), "application/json")}>
                <Download className="size-4" /> Sample JSON
              </button>
              <button type="button" className={button} onClick={() => download("pasty-questions-template.csv", templateCsv(sampleIds), "text/csv")}>
                <Download className="size-4" /> Sample CSV
              </button>
            </div>
            <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
              <li>
                <b>chapter_id</b> is the number from the chapter list at the bottom. You can use <b>chapter_number</b> instead.
              </li>
              <li>
                In a CSV, write the 4 options as <b>text|text|text|text</b> (A to D), and mark scheme points as{" "}
                <b>point|point|point</b>.
              </li>
              <li>
                Multiple choice rows need <b>options</b> and <b>correct_answer</b> (A to D). Written rows need{" "}
                <b>max_marks</b> (or enough mark scheme points).
              </li>
              <li>
                Optional columns: <b>variant</b>, <b>question_number</b>, <b>video_url</b>, <b>hint</b>, <b>examiner_notes</b>.
              </li>
            </ul>
          </section>

          {/* 2. data */}
          <section className="space-y-2">
            <h3 className="text-sm font-semibold">2. Choose your file, or paste the data</h3>
            <input ref={fileInput} type="file" accept=".json,.csv,.txt,application/json,text/csv" onChange={onFile} className="hidden" />
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className={button} onClick={() => fileInput.current?.click()}>
                <FileUp className="size-4" /> Choose file
              </button>
              {fileName && <span className="text-sm text-muted-foreground">{fileName}</span>}
            </div>
            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setResults(null);
              }}
              rows={5}
              spellCheck={false}
              placeholder="…or paste JSON / CSV here"
              aria-label="Paste JSON or CSV"
              className="w-full rounded-xl border border-border bg-background p-3 font-mono text-xs outline-none focus:border-primary"
            />
            {problem && (
              <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {problem}
              </p>
            )}
            <button
              type="button"
              onClick={check}
              disabled={!text.trim()}
              className="inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
            >
              Check data
            </button>
          </section>

          {/* 3. preview */}
          {results && (
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">3. Check the preview</h3>
              <p className="text-sm">
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">{good.length} ready</span>
                {bad.length > 0 && (
                  <>
                    {" · "}
                    <span className="font-semibold text-destructive">{bad.length} with problems</span> (these will be
                    skipped)
                  </>
                )}
              </p>

              <div className="max-h-80 overflow-auto rounded-xl border border-border">
                <table className="w-full min-w-[720px] text-left text-xs">
                  <thead className="sticky top-0 bg-muted text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Row</th>
                      <th className="px-3 py-2 font-medium">Paper</th>
                      <th className="px-3 py-2 font-medium">Question</th>
                      <th className="px-3 py-2 font-medium">Answer / marks</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((r) => {
                      const d = describeRow(r);
                      return (
                        <tr key={r.index} className={`border-t border-border align-top ${r.payload ? "" : "bg-destructive/5"}`}>
                          <td className="px-3 py-2 text-muted-foreground">{r.index}</td>
                          <td className="px-3 py-2">
                            <div>{d.where}</div>
                            {(d.when || d.number) && (
                              <div className="text-muted-foreground">
                                {[d.when, d.number && `Q${d.number}`].filter(Boolean).join(" · ")}
                              </div>
                            )}
                          </td>
                          <td className="max-w-xs px-3 py-2">
                            <p className="line-clamp-2">
                              {d.text || (d.hasPicture ? "Picture question" : <span className="text-muted-foreground">(empty)</span>)}
                            </p>
                          </td>
                          <td className="px-3 py-2">{r.payload ? d.answer : "—"}</td>
                          <td className="px-3 py-2">
                            {r.payload ? (
                              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                <CircleCheck className="size-3.5" /> Ready
                              </span>
                            ) : (
                              <span className="inline-flex items-start gap-1 text-destructive">
                                <CircleX className="mt-0.5 size-3.5 shrink-0" />
                                <span>{r.errors.join(" ")}</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {importError && (
                <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  {importError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={runImport}
                  disabled={good.length === 0 || importing}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90 disabled:opacity-60"
                >
                  {importing && <LoaderCircle className="size-4 animate-spin" />}
                  {importing ? "Importing…" : `Import ${good.length} question${good.length === 1 ? "" : "s"}`}
                </button>
                {bad.length > 0 && good.length > 0 && (
                  <span className="text-xs text-muted-foreground">Rows with problems are not imported.</span>
                )}
              </div>
              <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <ImageIcon className="mt-0.5 size-3.5 shrink-0" />
                Pictures cannot be uploaded in bulk. Add them afterwards with Edit (you can paste screenshots there).
              </p>
            </section>
          )}

          {/* chapter list */}
          <details className="rounded-xl border border-border px-4 py-3 text-sm">
            <summary className="cursor-pointer font-medium">Chapter list (chapter_id and chapter_number)</summary>
            {topicsError && <p className="mt-2 text-xs text-destructive">{topicsError}</p>}
            {["cambridge_0610", "cambridge_0625", "cambridge_0620", "edexcel_4bi1"].map((board) => (
              <div key={board} className="mt-3">
                <div className="text-xs font-semibold">
                  {configFor(board).short} — <code>{board}</code>
                </div>
                <ul className="mt-1 grid gap-x-6 gap-y-0.5 text-xs text-muted-foreground sm:grid-cols-2">
                  {topics
                    .filter((t) => t.board === board)
                    .map((t) => (
                      <li key={t.id}>
                        <b className="text-foreground">chapter_id {t.id}</b> · ch. {t.chapter_number} · {t.title}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </details>
        </div>
      )}
    </Modal>
  );
}
