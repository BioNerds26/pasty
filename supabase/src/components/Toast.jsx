import { useCallback, useEffect, useRef, useState } from "react";
import { CircleCheck, TriangleAlert, X } from "lucide-react";

import { cx } from "../lib/utils";

// A small message that appears for a few seconds and does not block anything.
//   const { toast, show, dismiss } = useToast();
//   show("Saved!");  show("Upload failed", "error");  <Toast toast={toast} onClose={dismiss} />
export function useToast() {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const dismiss = useCallback(() => {
    clearTimeout(timer.current);
    setToast(null);
  }, []);

  const show = useCallback((message, tone = "success") => {
    clearTimeout(timer.current);
    setToast({ message, tone, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), tone === "error" ? 7000 : 3200);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);
  return { toast, show, dismiss };
}

export default function Toast({ toast, onClose }) {
  if (!toast) return null;
  const error = toast.tone === "error";
  const Icon = error ? TriangleAlert : CircleCheck;

  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-20 z-[120] md:bottom-4 flex justify-center sm:inset-x-auto sm:right-6 sm:justify-end">
      <div
        key={toast.id}
        role={error ? "alert" : "status"}
        className={cx(
          "pointer-events-auto flex max-w-sm items-start gap-3 rounded-xl border bg-card px-4 py-3 text-sm shadow-lg",
          error ? "border-red-500/50" : "border-emerald-500/50"
        )}
      >
        <Icon className={cx("mt-0.5 size-4 shrink-0", error ? "text-red-500" : "text-emerald-500")} />
        <p className="flex-1 leading-snug">{toast.message}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss"
          className="text-muted-foreground transition hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
