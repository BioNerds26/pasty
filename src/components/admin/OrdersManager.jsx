import { useCallback, useEffect, useState } from "react";
import { Check, LoaderCircle, X } from "lucide-react";

import Card from "../Card";
import Segmented from "../Segmented";
import Toast, { useToast } from "../Toast";
import { formatEgp } from "../../lib/plan";
import { boardLabel } from "../../lib/practice";
import { supabase } from "../../lib/supabase";
import { cx } from "../../lib/utils";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "pending", label: "pending" },
  { value: "paid", label: "paid" },
  { value: "cancelled", label: "cancelled" },
];

const STATUS_STYLE = {
  pending: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  paid: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  cancelled: "bg-muted text-muted-foreground",
};

const when = (iso) =>
  iso ? new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

const orderId = (o) => o.id ?? o.order_id;

// How many orders wait for payment (badge on the admin tab). 0 if the function is not there yet.
export async function countPendingOrders() {
  const { data, error } = await supabase.rpc("admin_orders", { p_status: "pending" });
  return error || !Array.isArray(data) ? 0 : data.length;
}

function Field({ label, children }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="mt-0.5 break-words text-sm">{children}</div>
    </div>
  );
}

// All subscription orders (admin_orders). Confirm Payment switches the student to Pro; Cancel releases the credit.
export default function OrdersManager({ onCountChange }) {
  const [filter, setFilter] = useState("pending");
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [reload, setReload] = useState(0);
  const { toast, show, dismiss } = useToast();

  useEffect(() => {
    let cancelled = false;
    setError("");
    supabase
      .rpc("admin_orders", { p_status: filter === "all" ? null : filter })
      .then(({ data, error: dbError }) => {
        if (cancelled) return;
        if (dbError) {
          setError(dbError.message);
          setRows([]);
        } else {
          setRows(Array.isArray(data) ? data : []);
          if (filter === "pending") onCountChange?.(Array.isArray(data) ? data.length : 0);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [filter, reload, onCountChange]);

  const act = useCallback(
    async (order, fn, ask, done) => {
      if (busyId || !window.confirm(ask)) return;
      setBusyId(orderId(order));
      const { error: dbError } = await supabase.rpc(fn, { p_order: orderId(order) });
      setBusyId(null);
      if (dbError) {
        show(dbError.message || "Something went wrong", "error");
        return;
      }
      show(done);
      setReload((n) => n + 1);
      countPendingOrders().then((n) => onCountChange?.(n));
    },
    [busyId, show, onCountChange]
  );

  return (
    <div className="min-w-0 space-y-5">
      <Toast toast={toast} onClose={dismiss} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Orders students created. Check the payment arrived (match the ref and the exact amount), then confirm.
        </p>
        <div className="max-w-full overflow-x-auto">
          <Segmented label="Order status" value={filter} onChange={setFilter} options={FILTERS} />
        </div>
      </div>

      {error && <p className="text-sm text-destructive">Couldn't load orders: {error}</p>}
      {rows === null && !error && <p className="py-10 text-center text-sm text-muted-foreground">Loading orders…</p>}
      {rows && rows.length === 0 && !error && (
        <Card className="text-center text-sm text-muted-foreground">No {filter === "all" ? "" : filter} orders.</Card>
      )}

      <div className="grid min-w-0 gap-4">
        {(rows ?? []).map((o) => {
          const id = orderId(o);
          const busy = busyId === id;
          const credit = Number(o.credit_used) || 0;
          const friend = Number(o.friend_discount) || 0;
          return (
            <Card key={id} className="min-w-0 space-y-4 p-4 sm:p-5">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 flex-wrap items-center gap-3">
                  <span dir="ltr" className="select-all font-mono text-lg font-bold tracking-[0.15em]">
                    {o.ref}
                  </span>
                  <span className={cx("rounded-full px-2.5 py-1 text-xs font-semibold", STATUS_STYLE[o.status] ?? STATUS_STYLE.cancelled)}>
                    {o.status}
                  </span>
                </div>
                <span dir="ltr" className="text-lg font-bold tracking-tight">
                  {formatEgp(o.final_price)}
                </span>
              </div>

              <div className="grid min-w-0 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Student">
                  <span className="font-medium">{o.full_name}</span>{" "}
                  <span dir="ltr" className="text-muted-foreground">@{o.username}</span>
                </Field>
                <Field label="Board">{o.board ? boardLabel(o.board) : "—"}</Field>
                <Field label="Parent phone">
                  <span dir="ltr">{o.parent_phone || "—"}</span>
                </Field>
                <Field label="Plan">{o.plan_name}</Field>
                <Field label="Price breakdown">
                  <span dir="ltr">
                    {formatEgp(o.list_price)}
                    {friend > 0 && ` − ${formatEgp(friend)} friend`}
                    {credit > 0 && ` − ${formatEgp(credit)} credit`}
                    {` = ${formatEgp(o.final_price)}`}
                  </span>
                </Field>
                <Field label="Invite code used">
                  {o.referral_code_used ? (
                    <>
                      <span dir="ltr" className="font-mono">{o.referral_code_used}</span>
                      {o.code_owner_username && (
                        <span dir="ltr" className="text-muted-foreground"> (@{o.code_owner_username})</span>
                      )}
                    </>
                  ) : (
                    "—"
                  )}
                </Field>
              </div>

              <div className="flex min-w-0 flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
                <span>Created {when(o.created_at)}</span>
                {(o.paid_at || o.confirmed_at) && <span>Paid {when(o.paid_at ?? o.confirmed_at)}</span>}
                {o.cancelled_at && <span>Cancelled {when(o.cancelled_at)}</span>}
              </div>

              {o.status === "pending" && (
                <div className="flex flex-wrap gap-3 border-t border-border/60 pt-4">
                  <button
                    type="button"
                    disabled={Boolean(busyId)}
                    onClick={() =>
                      act(
                        o,
                        "admin_confirm_order",
                        `Confirm payment of ${formatEgp(o.final_price)} from @${o.username} (ref ${o.ref})? This activates Pro.`,
                        "Payment confirmed, Pro activated"
                      )
                    }
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90 disabled:opacity-50"
                  >
                    {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Check className="size-4" strokeWidth={3} />}
                    Confirm Payment
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busyId)}
                    onClick={() =>
                      act(o, "admin_cancel_order", `Cancel order ${o.ref} from @${o.username}?`, "Order cancelled")
                    }
                    className="inline-flex h-10 items-center gap-2 rounded-xl border border-border/60 px-4 text-sm font-semibold text-destructive transition hover:bg-destructive/10 disabled:opacity-50"
                  >
                    <X className="size-4" /> Cancel Order
                  </button>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
