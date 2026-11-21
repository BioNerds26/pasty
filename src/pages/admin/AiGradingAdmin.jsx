import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, LoaderCircle, Sparkles } from "lucide-react";

import { GradeResult, hasTextScheme, invokeGrader } from "../../components/AiGraderBox";
import Card from "../../components/Card";
import Segmented from "../../components/Segmented";
import Toast, { useToast } from "../../components/Toast";
import { supabase } from "../../lib/supabase";

// Admin page for Stage 12 (AI Examiner). Reached directly at /admin/ai-grading.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FIELDS = [
  ["free_daily_limit", "Free: gradings / day", 0, 100000],
  ["pro_daily_limit", "Pro: gradings / day", 0, 100000],
  ["per_question_daily_limit", "Per question / day / student", 0, 100000],
  ["global_daily_limit", "Global / day (all students)", 0, 100000],
  ["global_per_minute_limit", "Global / minute", 1, 60],
  ["max_answer_chars", "Max answer characters", 100, 6000],
];

const AUDIENCE = [
  { value: "off", label: "Off" },
  { value: "admins_only", label: "Admins only" },
  { value: "everyone", label: "Everyone" },
];

const PROVIDER_ORDERS = [
  { value: "cerebras,groq,gemini", label: "Cerebras → Groq → Gemini", note: "Recommended: 120B speed first, Gemini high-capacity backup" },
  { value: "cerebras,gemini,groq", label: "Cerebras → Gemini → Groq", note: "" },
  { value: "gemini,cerebras,groq", label: "Gemini → Cerebras → Groq", note: "Highest daily quota first" },
  { value: "groq,cerebras,gemini", label: "Groq → Cerebras → Gemini", note: "" },
];
const DEFAULT_ORDER = PROVIDER_ORDERS[0].value;

function Tile({ label, value }) {
  return (
    <div className="min-w-0 rounded-xl border border-border/60 bg-background p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold">{value ?? 0}</p>
    </div>
  );
}

function Chips({ title, map }) {
  const entries = Object.entries(map ?? {});
  return (
    <div className="min-w-0">
      <p className="mb-1 text-xs text-muted-foreground">{title}</p>
      <div className="flex flex-wrap gap-1.5">
        {entries.length === 0 && <span className="text-xs text-muted-foreground">none</span>}
        {entries.map(([k, v]) => (
          <span key={k} className="rounded-full bg-muted px-2.5 py-0.5 text-xs">
            {k}: <strong>{v}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

// The Edge Function writes "via:<provider>|<failed attempts>" into error_code on success,
// and "g:<reason>,c:<reason>,q:<reason>" (Gemini, Cerebras, Groq) on failure. No SQL change needed.
const PROVIDER_LABEL = { gemini: "Gemini", cerebras: "Cerebras", groq: "Groq" };
function providerOf(log) {
  const m = /^via:(gemini|cerebras|groq)(?:\|(.*))?$/.exec(log.error_code ?? "");
  if (m) return { name: PROVIDER_LABEL[m[1]], fallbackTrail: m[2] ?? "", error: "" };
  return { name: "—", fallbackTrail: "", error: log.error_code ?? "" };
}

function AttemptsNote({ res }) {
  if (!res?.provider) return null;
  const failed = (res.attempts ?? []).filter((a) => a.error_code !== "no_key");
  return (
    <p className="rounded-xl border border-border/60 bg-background p-3 text-xs" dir="ltr">
      Graded by <strong>{PROVIDER_LABEL[res.provider] ?? res.provider}</strong> ({res.model_used})
      {failed.length > 0 && (
        <span className="text-muted-foreground">
          {" "}after fallback: {failed.map((a) => `${PROVIDER_LABEL[a.provider]} ${a.error_code}`).join(", ")}
        </span>
      )}
    </p>
  );
}

const inputCls =
  "h-10 w-full min-w-0 rounded-xl border border-border/60 bg-background px-3 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/25";
const primaryBtn =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50";
const outlineBtn =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border/60 bg-transparent px-4 text-sm font-medium transition hover:bg-muted disabled:opacity-50";

export default function AiGradingAdmin() {
  const { toast, show, dismiss } = useToast();
  const [overview, setOverview] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [models, setModels] = useState([]);
  const [modelBusy, setModelBusy] = useState("");
  const [modelNote, setModelNote] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_ai_grading_overview");
    if (error || !data) {
      setLoadError(error?.message || "Could not load. Did you run the _06_ SQL migration?");
      return;
    }
    setLoadError("");
    setOverview(data);
    setForm((f) => f ?? { ...data.settings, provider_order: data.settings?.provider_order || DEFAULT_ORDER });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    for (const [k, label, lo, hi] of FIELDS) {
      const n = Number(form[k]);
      if (!Number.isInteger(n) || n < lo || n > hi) return show(`${label}: whole number ${lo}..${hi}`, "error");
    }
    const model = String(form.model ?? "").trim();
    if (!model || /\s/.test(model)) return show("Model name is empty or has spaces", "error");
    setSaving(true);
    const patch = { audience: form.audience, model, provider_order: form.provider_order || DEFAULT_ORDER };
    for (const [k] of FIELDS) patch[k] = Number(form[k]);
    const { error } = await supabase.rpc("admin_update_ai_grading_settings", { p_patch: patch });
    setSaving(false);
    if (error) return show(error.message, "error");
    show("Saved", "success");
    setForm(null);
    load();
  }

  async function adminCall(action, extra = {}) {
    setModelBusy(action);
    setModelNote("");
    const res = await invokeGrader({ action, ...extra });
    setModelBusy("");
    return res;
  }

  async function loadModels() {
    const res = await adminCall("list_models");
    if (res.ok && Array.isArray(res.models)) {
      setModels(res.models);
      setModelNote(`${res.models.length} models loaded`);
    } else setModelNote(failNote(res));
  }

  function failNote(res) {
    const bits = [res.error_code, res.http_status, res.detail, res.latency_ms ? `${res.latency_ms} ms` : ""].filter(Boolean).join(" | ");
    return `Failed: ${res.code ?? "error"}${res.message_en ? ` – ${res.message_en}` : ""}${bits ? ` [${bits}]` : ""}`;
  }

  async function testModel() {
    const res = await adminCall("test_model", { model: String(form.model ?? "").trim() });
    setModelNote(res.ok ? `Gemini model works ✔ (${res.latency_ms ?? "?"} ms)` : failNote(res));
  }

  // fallback providers: tests the server's default model (secrets CEREBRAS_MODEL / GROQ_MODEL can change it)
  async function testProvider(provider) {
    const res = await adminCall("test_model", { provider });
    const label = PROVIDER_LABEL[provider];
    setModelNote(res.ok ? `${label} works ✔ (${res.model}, ${res.latency_ms ?? "?"} ms)` : `${label}: ${failNote(res)}`);
  }

  /* ---------------- Try it ---------------- */
  const [lookup, setLookup] = useState("");
  const [candidates, setCandidates] = useState([]);
  const [q, setQ] = useState(null);
  const [sample, setSample] = useState("");
  const [running, setRunning] = useState(false);
  const [tryRes, setTryRes] = useState(null);

  async function findQuestion() {
    const v = lookup.trim();
    if (!v) return;
    setQ(null);
    setTryRes(null);
    setCandidates([]);
    const cols = "id,board,paper,format,stem,max_marks,mark_scheme,mark_scheme_points,stem_image_urls,sub_label,source_code";
    const query = supabase.from("questions").select(cols).limit(5);
    const { data, error } = await (UUID.test(v) ? query.eq("id", v) : query.eq("source_code", v));
    if (error) return show(error.message, "error");
    if (!data?.length) return show("No question found", "error");
    if (data.length === 1) setQ(data[0]);
    else setCandidates(data);
  }

  async function runTry() {
    setRunning(true);
    setTryRes(null);
    const res = await invokeGrader({ question_id: q.id, answer: sample.trim() });
    setRunning(false);
    setTryRes(res);
  }

  const s = overview?.today;
  const eligible = q && q.format === "written" && hasTextScheme(q);

  return (
    <div className="w-full min-w-0 max-w-full space-y-6">
      <Link to="/admin" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Admin
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">AI grading (Stage 12)</h1>
      {loadError && <p className="rounded-xl border border-destructive/40 p-3 text-sm text-destructive">{loadError}</p>}

      {form && (
        <Card className="min-w-0 space-y-4">
          <h2 className="font-semibold">Settings</h2>
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Who can use it</p>
            <Segmented label="Audience" options={AUDIENCE} value={form.audience} onChange={(v) => setForm({ ...form, audience: v })} />
            <p className="text-xs text-muted-foreground">Admins always pass, even when Off.</p>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="ai-model">Gemini model</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input id="ai-model" className={inputCls} value={form.model ?? ""} onChange={(e) => setForm({ ...form, model: e.target.value })} />
              <button type="button" className={outlineBtn} onClick={loadModels} disabled={!!modelBusy}>
                {modelBusy === "list_models" && <LoaderCircle className="size-4 animate-spin" />} Load models
              </button>
              <button type="button" className={outlineBtn} onClick={testModel} disabled={!!modelBusy}>
                {modelBusy === "test_model" && <LoaderCircle className="size-4 animate-spin" />} Test model
              </button>
            </div>
            {models.length > 0 && (
              <select className={inputCls} value="" onChange={(e) => e.target.value && setForm({ ...form, model: e.target.value })}>
                <option value="">Pick from the list…</option>
                {models.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" className={outlineBtn} onClick={() => testProvider("cerebras")} disabled={!!modelBusy}>
                {modelBusy === "test_model" && <LoaderCircle className="size-4 animate-spin" />} Test Cerebras
              </button>
              <button type="button" className={outlineBtn} onClick={() => testProvider("groq")} disabled={!!modelBusy}>
                {modelBusy === "test_model" && <LoaderCircle className="size-4 animate-spin" />} Test Groq
              </button>
            </div>
            {modelNote && <p className="text-xs text-muted-foreground">{modelNote}</p>}
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="ai-provider-order">Provider priority order</label>
            <select
              id="ai-provider-order"
              className={inputCls}
              value={form.provider_order || DEFAULT_ORDER}
              onChange={(e) => setForm({ ...form, provider_order: e.target.value })}
            >
              {PROVIDER_ORDERS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}{o.note ? ` — ${o.note}` : ""}</option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">Each request starts with the first provider. On a rate limit (429) or overload (503) it moves to the next one instantly. A provider with no key is skipped.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {FIELDS.map(([k, label, lo, hi]) => (
              <label key={k} className="min-w-0 space-y-1 text-sm">
                <span className="font-medium">{label}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={lo}
                  max={hi}
                  className={inputCls}
                  value={form[k] ?? ""}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <button type="button" className={primaryBtn} onClick={save} disabled={saving}>
            {saving && <LoaderCircle className="size-4 animate-spin" />} Save settings
          </button>
        </Card>
      )}

      {s && (
        <Card className="min-w-0 space-y-4">
          <h2 className="font-semibold">Today</h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Tile label="Success" value={s.success} />
            <Tile label="Failed" value={s.failed} />
            <Tile label="Refused" value={s.refused} />
            <Tile label="In progress" value={s.reserved} />
          </div>
          <Chips title="Refused by reason" map={s.refused_by_reason} />
          <Chips title="Failed by reason" map={s.failed_by_reason} />
        </Card>
      )}

      {overview && (
        <Card className="min-w-0 space-y-3">
          <h2 className="font-semibold">Last 50 requests</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  {["Time", "Student", "Question", "Tier", "Status", "Provider", "Marks", "Chars", "ms", "Error"].map((h) => (
                    <th key={h} className="px-2 py-1.5 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(overview.logs ?? []).map((l) => (
                  <tr key={l.id} className="border-t border-border/60">
                    <td className="whitespace-nowrap px-2 py-1.5">{new Date(l.created_at).toLocaleString()}</td>
                    <td className="px-2 py-1.5">{l.full_name || l.username || "—"}</td>
                    <td className="px-2 py-1.5">{l.source_code || (l.question_id ? String(l.question_id).slice(0, 8) : "—")}</td>
                    <td className="px-2 py-1.5">{l.tier}</td>
                    <td className="px-2 py-1.5">{l.status}</td>
                    <td className="px-2 py-1.5" title={providerOf(l).fallbackTrail ? `Fallback: ${providerOf(l).fallbackTrail}` : ""}>
                      {providerOf(l).name}
                      {providerOf(l).fallbackTrail && <span className="text-amber-600"> ↩</span>}
                    </td>
                    <td className="px-2 py-1.5">{l.awarded ?? "—"}{l.max_marks != null ? ` / ${l.max_marks}` : ""}</td>
                    <td className="px-2 py-1.5">{l.answer_chars}</td>
                    <td className="px-2 py-1.5">{l.latency_ms ?? "—"}</td>
                    <td className="px-2 py-1.5">{providerOf(l).error}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card className="min-w-0 space-y-4">
        <h2 className="font-semibold">Try it</h2>
        <p className="text-xs text-muted-foreground">Runs a real grading as you (admin: no daily limit). Nothing is saved to any student's answers.</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input className={inputCls} placeholder="Question id (uuid) or source code" value={lookup} onChange={(e) => setLookup(e.target.value)} />
          <button type="button" className={outlineBtn} onClick={findQuestion}>Find</button>
        </div>
        {candidates.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground">Several matches, pick one:</p>
            {candidates.map((c) => (
              <button key={c.id} type="button" onClick={() => { setQ(c); setCandidates([]); }} className="block w-full min-w-0 truncate rounded-xl border border-border/60 px-3 py-2 text-left text-xs hover:bg-muted">
                {c.source_code} {c.sub_label ?? ""} · {c.stem}
              </button>
            ))}
          </div>
        )}
        {q && (
          <div className="min-w-0 space-y-4">
            <div className="min-w-0 rounded-xl border border-border/60 bg-background p-3 text-sm">
              <p className="text-xs text-muted-foreground">{q.board} · {q.paper} · {q.max_marks} marks · {q.format}</p>
              <p className="mt-1 whitespace-pre-wrap break-words">{q.stem}</p>
            </div>
            {!eligible && <p className="text-sm text-amber-600">Not eligible: needs format "written" and a text mark scheme.</p>}
            <textarea rows={5} className={`${inputCls} h-auto py-2`} placeholder="Sample student answer…" value={sample} onChange={(e) => setSample(e.target.value)} />
            <p className="text-xs text-muted-foreground" dir="ltr">{sample.trim().length} / {form?.max_answer_chars ?? 1500}</p>
            <button type="button" className={outlineBtn} onClick={runTry} disabled={running || sample.trim().length < 10}>
              {running ? <LoaderCircle className="size-4 animate-spin" /> : <Sparkles className="size-4" />} Run
            </button>
            {tryRes && !tryRes.ok && <p className="rounded-xl border border-destructive/40 p-3 text-sm text-destructive">{tryRes.code}: {tryRes.message_en ?? ""}{tryRes.attempts?.length ? ` [${tryRes.attempts.map((a) => `${PROVIDER_LABEL[a.provider]}: ${a.error_code}`).join(" | ")}]` : ""}</p>}
            {tryRes?.ok && <AttemptsNote res={tryRes} />}
            <div className="grid min-w-0 gap-4 lg:grid-cols-2">
              {tryRes?.ok && (
                <div dir="rtl" lang="ar" className="min-w-0">
                  <GradeResult result={tryRes.result} answer={sample.trim()} />
                </div>
              )}
              {tryRes?.ok && (
                <div className="min-w-0 rounded-xl border border-border/60 p-3 text-sm">
                  <p className="mb-1 text-xs font-semibold text-muted-foreground">Official mark scheme</p>
                  {Array.isArray(q.mark_scheme_points) && q.mark_scheme_points.length > 0 ? (
                    <ol className="list-decimal space-y-1 ps-5">
                      {q.mark_scheme_points.map((p, i) => (
                        <li key={i} className="break-words">{typeof p === "string" ? p : p?.text}</li>
                      ))}
                    </ol>
                  ) : (
                    <p className="whitespace-pre-wrap break-words">{q.mark_scheme}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </Card>

      <Toast toast={toast} onClose={dismiss} />
    </div>
  );
}
