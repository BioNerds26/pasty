import { useCallback, useEffect, useMemo, useState } from "react";
import { MessageCircle, RotateCcw } from "lucide-react";

import { inputClass } from "../AuthLayout";
import Card from "../Card";
import Skeleton from "../Skeleton";
import { parentDigits } from "../../lib/parentShare";
import { boardLabel } from "../../lib/practice";
import { supabase } from "../../lib/supabase";
import { cx } from "../../lib/utils";

// Admin "Parent links": every parent link a student created, with whether it was sent and opened (admin_parent_leads()).
const FILTERS = [
  { value: "all", label: "All links" },
  { value: "unpaid", label: "Not subscribed yet" },
  { value: "opened", label: "Opened but not paid" },
];

const fmt = (v) =>
  v ? new Date(v).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";

// A polite follow-up in Arabic (not editable)
const followUp = (name) =>
  `السلام عليكم، معاك فريق Pasty 👋\nبنتواصل بخصوص تقرير ${name || "ابنك"} في الأحياء اللي اتبعتلكم. لو عندكم أي سؤال عن الاشتراك أو طريقة الدفع إحنا تحت أمركم. شكراً لوقتكم ❤️`;

function statusOf(r) {
  if (r.revoked_at) return "Stopped";
  if (new Date(r.expires_at) <= new Date()) return "Expired";
  return "Active";
}

export default function ParentLinks() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setError("");
    setRows(null);
    const { data, error: e } = await supabase.rpc("admin_parent_leads");
    if (e) setError("Couldn't load parent links. Have you run the Part 2B SQL? " + e.message);
    else setRows(Array.isArray(data) ? data : []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (rows ?? []).filter((r) => {
      // A link the student stopped on purpose is not a lead to chase
      if (filter !== "all" && (r.is_pro || r.revoked_at)) return false;
      if (filter === "opened" && !(r.view_count > 0)) return false;
      if (!needle) return true;
      return [r.full_name, r.username, r.ref].filter(Boolean).some((v) => v.toLowerCase().includes(needle));
    });
  }, [rows, filter, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, username or link code"
          aria-label="Search parent links"
          className={cx(inputClass, "min-w-56 flex-1")}
        />
        <select aria-label="Filter" value={filter} onChange={(e) => setFilter(e.target.value)} className={cx(inputClass, "w-auto")}>
          {FILTERS.map((f) => (
            <option key={f.value} value={f.value}>{f.label}</option>
          ))}
        </select>
        <button type="button" onClick={load} className="inline-flex h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm font-medium hover:bg-muted">
          <RotateCcw className="size-4" /> Refresh
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
      )}

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[60rem] text-left text-sm">
            <thead className="border-b border-border bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                {["Student", "Board", "Challenge", "Plan", "Link", "Sent", "Opened", ""].map((h) => (
                  <th key={h || "act"} className="px-4 py-3 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows === null && !error && (
                <tr><td colSpan={8} className="p-4"><Skeleton className="h-10 w-full" /></td></tr>
              )}
              {rows !== null && shown.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">No parent links here yet.</td></tr>
              )}
              {shown.map((r) => {
                const digits = parentDigits(r.parent_phone);
                const status = statusOf(r);
                return (
                  <tr key={`${r.ref}-${r.created_at}`} className={cx(status !== "Active" && "opacity-60")}>
                    <td className="px-4 py-3">
                      <div className="font-medium">{r.full_name}</div>
                      <div className="text-xs text-muted-foreground">@{r.username}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{boardLabel(r.board)}</td>
                    <td className="px-4 py-3">{r.has_completed_challenge ? "Done" : "Not yet"}</td>
                    <td className="px-4 py-3">{r.is_pro ? "Pro" : "Free"}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="font-mono text-xs">{r.ref}</span>
                      <div className="text-xs text-muted-foreground">{status}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {fmt(r.sent_at)}
                      {r.sent_count > 1 && <div className="text-xs text-muted-foreground">{r.sent_count} times</div>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {r.view_count > 0 ? `${r.view_count} · ${fmt(r.first_viewed_at)}` : "Not opened"}
                    </td>
                    <td className="px-4 py-3">
                      {digits ? (
                        <a
                          href={`https://wa.me/${digits}?text=${encodeURIComponent(followUp(r.full_name?.split(" ")[0]))}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
                        >
                          <MessageCircle className="size-3.5" /> WhatsApp parent
                        </a>
                      ) : (
                        <span className="text-xs text-muted-foreground">No number</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
