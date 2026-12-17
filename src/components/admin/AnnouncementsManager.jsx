import { useEffect, useState } from "react";
import { FileQuestion, Megaphone, Pencil, Send, Trash2, X } from "lucide-react";

import { inputClass } from "../AuthLayout";
import Card from "../Card";
import Toast, { useToast } from "../Toast";
import { useAuth } from "../../lib/auth";
import { BOARDS, boardLabel } from "../../lib/practice";
import { supabase } from "../../lib/supabase";
import { cx } from "../../lib/utils";

export default function AnnouncementsManager() {
  const { user } = useAuth();
  const { toast, show, dismiss } = useToast();
  const [items, setItems] = useState(null);
  const [topics, setTopics] = useState([]);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({ title: "", body: "", actionUrl: "", actionLabel: "" });
  const [savingEdit, setSavingEdit] = useState(false);

  const [kind, setKind] = useState("message");
  const [targetBoard, setTargetBoard] = useState("");
  const [targetPlan, setTargetPlan] = useState("");
  const [quizTopicId, setQuizTopicId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [actionUrl, setActionUrl] = useState("");
  const [actionLabel, setActionLabel] = useState("");

  async function load() {
    const [annRes, topRes] = await Promise.all([
      supabase
        .from("announcements")
        .select("id, title, body, kind, action_url, action_label, target_board, target_plan, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("topics")
        .select("id, board, chapter_number, title")
        .order("chapter_number"),
    ]);

    if (annRes.error) {
      setError(
        /announcements|schema cache|does not exist/i.test(annRes.error.message || "")
          ? "Notifications table is not set up yet. Run supabase/migrations/2026-11-25_11_notifications_and_planner.sql in Supabase SQL Editor first."
          : annRes.error.message
      );
      setItems([]);
    } else {
      setItems(annRes.data ?? []);
    }
    if (!topRes.error && topRes.data) setTopics(topRes.data);
  }

  useEffect(() => {
    load();
  }, []);

  function handleKindChange(nextKind) {
    setKind(nextKind);
    if (nextKind === "quiz") {
      if (!actionLabel) setActionLabel("Start Weekly Quiz");
    } else {
      setQuizTopicId("");
    }
  }

  function handlePickQuizTopic(id) {
    setQuizTopicId(id);
    const t = topics.find((item) => String(item.id) === String(id));
    if (t) {
      setTargetBoard(t.board);
      setTitle(`Weekly Quiz: Ch.${t.chapter_number} — ${t.title}`);
      setActionUrl(`/practice/session?mode=classified&topic=${t.id}`);
      if (!actionLabel) setActionLabel("Start Weekly Quiz");
    }
  }

  async function handleSend(e) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      return show("Please enter both a title and a message.", "error");
    }
    setSending(true);
    setError("");
    const payload = {
      title: title.trim(),
      body: body.trim(),
      kind,
      target_board: targetBoard || null,
      target_plan: targetPlan || null,
      action_url: actionUrl.trim() || null,
      action_label: actionLabel.trim() || null,
      created_by: user?.id ?? null,
    };

    const { data, error: dbErr } = await supabase
      .from("announcements")
      .insert(payload)
      .select()
      .single();
    setSending(false);

    if (dbErr) {
      setError(dbErr.message);
      return show("Couldn't send notification.", "error");
    }

    setItems((prev) => [data, ...(prev ?? [])]);
    setTitle("");
    setBody("");
    setActionUrl("");
    setActionLabel("");
    setQuizTopicId("");
    show("Notification sent to students!");
  }

  async function handleDelete(id) {
    if (!window.confirm("Delete this notification for all students?")) return;
    const prev = items;
    setItems((list) => list.filter((i) => i.id !== id));
    const { error: dbErr } = await supabase.from("announcements").delete().eq("id", id);
    if (dbErr) {
      setItems(prev);
      show("Couldn't delete notification.", "error");
    } else {
      show("Deleted");
    }
  }

  function startEdit(item) {
    setEditingId(item.id);
    setDraft({
      title: item.title ?? "",
      body: item.body ?? "",
      actionUrl: item.action_url ?? "",
      actionLabel: item.action_label ?? "",
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setDraft({ title: "", body: "", actionUrl: "", actionLabel: "" });
  }

  async function saveEdit(id) {
    if (!draft.title.trim() || !draft.body.trim()) {
      return show("A message needs a title and a body.", "error");
    }
    setSavingEdit(true);
    const patch = {
      title: draft.title.trim(),
      body: draft.body.trim(),
      action_url: draft.actionUrl.trim() || null,
      action_label: draft.actionLabel.trim() || null,
    };
    const { data, error: dbErr } = await supabase
      .from("announcements")
      .update(patch)
      .eq("id", id)
      .select("id, title, body, kind, action_url, action_label, target_board, target_plan, created_at");
    setSavingEdit(false);
    if (dbErr) return show("Couldn't save the change.", "error");
    setItems((list) => (list ?? []).map((i) => (i.id === id ? (data?.[0] ?? { ...i, ...patch }) : i)));
    cancelEdit();
    show("Message updated for students");
  }

  const visibleTopics = targetBoard ? topics.filter((t) => t.board === targetBoard) : topics;

  return (
    <section className="space-y-6">
      <Card className="p-5 sm:p-6">
        <div className="mb-4">
          <h2 className="text-lg font-semibold tracking-tight">Send Message or Weekly Quiz to Students</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Appears instantly in the notification bell next to the theme toggle in every targeted student's top bar.
          </p>
        </div>

        {error && (
          <p role="alert" className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
            {error}
          </p>
        )}

        <form onSubmit={handleSend} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-muted-foreground">Notification type</span>
              <select value={kind} onChange={(e) => handleKindChange(e.target.value)} className={inputClass}>
                <option value="message">General Message</option>
                <option value="quiz">Weekly Quiz Challenge</option>
                <option value="update">Platform Update</option>
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-semibold text-muted-foreground">Target syllabus</span>
              <select value={targetBoard} onChange={(e) => setTargetBoard(e.target.value)} className={inputClass}>
                <option value="">All boards (0610 & 4BI1)</option>
                {BOARDS.map((b) => (
                  <option key={b.value} value={b.value}>
                    {b.short} only
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-semibold text-muted-foreground">Target plan</span>
              <select value={targetPlan} onChange={(e) => setTargetPlan(e.target.value)} className={inputClass}>
                <option value="">All students (Free & Pro)</option>
                <option value="pro">Pro students only</option>
                <option value="free">Free trial students only</option>
              </select>
            </label>
          </div>

          {kind === "quiz" && (
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-primary">Quick-link a chapter for this Weekly Quiz</span>
              <select
                value={quizTopicId}
                onChange={(e) => handlePickQuizTopic(e.target.value)}
                className={inputClass}
              >
                <option value="">Choose a chapter to auto-fill the quiz link…</option>
                {visibleTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    [{t.board === "edexcel_4bi1" ? "4BI1" : "0610"}] Ch.{t.chapter_number} — {t.title}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block space-y-1 text-sm">
            <span className="font-medium">Title</span>
            <input
              type="text"
              maxLength={140}
              placeholder={kind === "quiz" ? "e.g. Saturday Weekly Quiz: Enzymes" : "e.g. New Paper 4 videos uploaded!"}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
            />
          </label>

          <label className="block space-y-1 text-sm">
            <span className="font-medium">Message</span>
            <textarea
              rows={3}
              maxLength={2000}
              placeholder="Write your announcement or quiz instructions in Arabic or English…"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className={cx(inputClass, "h-auto py-2.5")}
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-muted-foreground">Action link (optional)</span>
              <input
                type="text"
                placeholder="e.g. /practice/session?mode=classified&topic=5"
                value={actionUrl}
                onChange={(e) => setActionUrl(e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-muted-foreground">Button text (optional)</span>
              <input
                type="text"
                placeholder="e.g. Start Weekly Quiz"
                value={actionLabel}
                onChange={(e) => setActionLabel(e.target.value)}
                className={inputClass}
              />
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={sending}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90 disabled:opacity-50"
            >
              <Send className="size-4" /> {sending ? "Sending…" : "Send to students"}
            </button>
          </div>
        </form>
      </Card>

      {/* Sent history */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-muted-foreground">Sent notifications ({items?.length ?? 0})</h3>
        <p className="text-xs text-muted-foreground">
          Every message here lives in the site only: students read it in the bell in their top bar. Editing changes
          what they see from now on, and deleting takes it out of the bell. Nothing is emailed or sent to Telegram,
          so there is no second copy anywhere to chase.
        </p>
        {items === null ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
        ) : items.length === 0 ? (
          <Card className="text-center text-sm text-muted-foreground">No notifications sent yet.</Card>
        ) : (
          <ul className="space-y-2.5">
            {items.map((item) => (
              <li key={item.id}>
                <Card className="flex items-start justify-between gap-4 p-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 font-semibold text-accent-foreground">
                        {item.kind === "quiz" ? <FileQuestion className="size-3" /> : <Megaphone className="size-3" />}
                        {item.kind === "quiz" ? "Weekly Quiz" : item.kind === "update" ? "Update" : "Message"}
                      </span>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
                        {item.target_board ? boardLabel(item.target_board) : "All boards"}
                      </span>
                      {item.target_plan && (
                        <span className="rounded-full bg-muted px-2 py-0.5 uppercase text-muted-foreground">
                          {item.target_plan}
                        </span>
                      )}
                      <span className="text-muted-foreground">
                        {new Date(item.created_at).toLocaleString()}
                      </span>
                    </div>

                    {editingId === item.id ? (
                      <div className="space-y-2 pt-1">
                        <label className="block space-y-1 text-xs">
                          <span className="font-medium text-muted-foreground">Title</span>
                          <input
                            type="text"
                            maxLength={140}
                            value={draft.title}
                            onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                            className={inputClass}
                          />
                        </label>
                        <label className="block space-y-1 text-xs">
                          <span className="font-medium text-muted-foreground">Message</span>
                          <textarea
                            rows={3}
                            maxLength={2000}
                            value={draft.body}
                            onChange={(e) => setDraft((d) => ({ ...d, body: e.target.value }))}
                            className={cx(inputClass, "h-auto py-2.5")}
                          />
                        </label>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <label className="space-y-1 text-xs">
                            <span className="font-medium text-muted-foreground">Action link</span>
                            <input
                              type="text"
                              placeholder="e.g. /revision"
                              value={draft.actionUrl}
                              onChange={(e) => setDraft((d) => ({ ...d, actionUrl: e.target.value }))}
                              className={inputClass}
                            />
                          </label>
                          <label className="space-y-1 text-xs">
                            <span className="font-medium text-muted-foreground">Button text</span>
                            <input
                              type="text"
                              value={draft.actionLabel}
                              onChange={(e) => setDraft((d) => ({ ...d, actionLabel: e.target.value }))}
                              className={inputClass}
                            />
                          </label>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => saveEdit(item.id)}
                            disabled={savingEdit}
                            className="inline-flex h-9 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
                          >
                            <Send className="size-3.5" /> {savingEdit ? "Saving…" : "Save change"}
                          </button>
                          <button
                            type="button"
                            onClick={cancelEdit}
                            disabled={savingEdit}
                            className="inline-flex h-9 items-center gap-2 rounded-xl border border-border px-3 text-xs font-semibold transition hover:bg-muted disabled:opacity-50"
                          >
                            <X className="size-3.5" /> Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="font-semibold">{item.title}</p>
                        <p className="whitespace-pre-line text-xs text-muted-foreground">{item.body}</p>
                        {(item.action_url || item.action_label) && (
                          <p className="text-[11px] text-muted-foreground">
                            Button: {item.action_label || "(no text)"}
                            {item.action_url ? ` → ${item.action_url}` : " (no link)"}
                          </p>
                        )}
                      </>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => (editingId === item.id ? cancelEdit() : startEdit(item))}
                      aria-label={editingId === item.id ? "Stop editing" : "Edit notification"}
                      className="inline-flex size-9 items-center justify-center rounded-xl border border-border text-muted-foreground transition hover:border-primary hover:text-primary"
                    >
                      <Pencil className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label="Delete notification"
                      className="inline-flex size-9 items-center justify-center rounded-xl border border-border text-muted-foreground transition hover:border-red-500/50 hover:text-red-600"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Toast toast={toast} onClose={dismiss} />
    </section>
  );
}
