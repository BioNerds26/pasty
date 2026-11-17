import { useEffect, useRef, useState } from "react";
import { Check, WifiOff } from "lucide-react";

// A small pill under the top bar: "You're offline" while the internet is down,
// then "Back online ✓" for a few seconds once it returns.
export default function OfflineBanner() {
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  const [back, setBack] = useState(false);
  const timer = useRef(null);

  useEffect(() => {
    const goOffline = () => {
      clearTimeout(timer.current);
      setBack(false);
      setOnline(false);
    };
    const goOnline = () => {
      setOnline(true);
      setBack(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setBack(false), 3000);
    };
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
      clearTimeout(timer.current);
    };
  }, []);

  if (online && !back) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[4.5rem] z-[120] flex justify-center px-4 print:hidden">
      <div
        role="status"
        aria-live="polite"
        className={
          "pointer-events-auto inline-flex max-w-full items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium shadow-lg backdrop-blur " +
          (online
            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
            : "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200")
        }
      >
        {online ? <Check className="size-4 shrink-0" strokeWidth={3} /> : <WifiOff className="size-4 shrink-0" />}
        <span className="min-w-0">
          {online ? "Back online ✓" : "You're offline — check your connection before submitting"}
        </span>
      </div>
    </div>
  );
}
