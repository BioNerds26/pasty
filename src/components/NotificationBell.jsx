import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CheckCheck, FileQuestion, Megaphone, Sparkles } from "lucide-react";

import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";
import { cx } from "../lib/utils";

const KIND_META = {
  quiz: { icon: FileQuestion, badge: "Weekly Quiz", tone: "bg-primary/15 text-primary" },
  update: { icon: Sparkles, badge: "Update", tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  message: { icon: Megaphone, badge: "Message", tone: "bg-accent text-accent-foreground" },
};

function timeAgo(iso) {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function NotificationBell() {
  const { user, board, isPro } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [readIds, setReadIds] = useState(new Set());
  const boxRef = useRef(null);

  const load = useCallback(async () => {
    if (!user?.id) return;
    const [annRes, readsRes] = await Promise.all([
      supabase
        .from("announcements")
        .select("id, title, body, kind, action_url, action_label, target_board, target_plan, created_at")
        .order("created_at", { ascending: false })
        .limit(25),
      supabase
        .from("announcement_reads")
        .select("announcement_id")
        .eq("user_id", user.id),
    ]);

    if (annRes.error) return; // table not created yet: stay quietly empty
    const filtered = (annRes.data ?? []).filter((a) => {
      if (a.target_board && board && a.target_board !== board) return false;
      if (a.target_plan === "pro" && !isPro) return false;
      if (a.target_plan === "free" && isPro) return false;
      return true;
    });
    setItems(filtered);
    if (!readsRes.error && readsRes.data) {
      setReadIds(new Set(readsRes.data.map((r) => r.announcement_id)));
    }
  }, [user?.id, board, isPro]);

  useEffect(() => {
    load();
  }, [load]);

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const unreadCount = items.filter((i) => !readIds.has(i.id)).length;

  async function markRead(id) {
    if (!user?.id || readIds.has(id)) return;
    setReadIds((prev) => new Set([...prev, id]));
    await supabase.from("announcement_reads").upsert({ announcement_id: id, user_id: user.id });
  }

  async function markAllRead() {
    if (!user?.id || unreadCount === 0) return;
    const unread = items.filter((i) => !readIds.has(i.id));
    setReadIds(new Set(items.map((i) => i.id)));
    await supabase
      .from("announcement_reads")
      .upsert(unread.map((i) => ({ announcement_id: i.id, user_id: user.id })));
  }

  if (!user) return null;

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        aria-expanded={open}
        title="Notifications"
        className="relative inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <Bell className="size-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Notifications list"
          className="fixed inset-x-3 top-[calc(var(--header-h)+0.25rem)] z-50 overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold tracking-tight">Notifications</h2>
              <p className="text-[11px] text-muted-foreground">Messages & weekly quizzes</p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-primary transition hover:bg-primary/10"
              >
                <CheckCheck className="size-3.5" /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[70vh] divide-y divide-border overflow-y-auto">
            {items.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-muted-foreground">
                No notifications yet. Announcements and weekly quizzes will appear here.
              </div>
            ) : (
              items.map((item) => {
                const unread = !readIds.has(item.id);
                const meta = KIND_META[item.kind] ?? KIND_META.message;
                const Icon = meta.icon;
                return (
                  <div
                    key={item.id}
                    onClick={() => markRead(item.id)}
                    className={cx(
                      "cursor-pointer space-y-1.5 px-4 py-3.5 transition hover:bg-muted/50",
                      unread && "bg-primary/[0.04]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold", meta.tone)}>
                        <Icon className="size-3" /> {meta.badge}
                      </span>
                      <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        {timeAgo(item.created_at)}
                        {unread && <span className="size-2 rounded-full bg-primary" aria-label="Unread" />}
                      </span>
                    </div>
                    <p className="text-sm font-semibold leading-snug">{item.title}</p>
                    <p className="whitespace-pre-line text-xs leading-relaxed text-muted-foreground">{item.body}</p>
                    {item.action_url && (
                      <div className="pt-1">
                        <Link
                          to={item.action_url}
                          onClick={() => {
                            markRead(item.id);
                            setOpen(false);
                          }}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition hover:opacity-90"
                        >
                          {item.action_label?.trim() || (item.kind === "quiz" ? "Start Weekly Quiz" : "Open")}
                        </Link>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
