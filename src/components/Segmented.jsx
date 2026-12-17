import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { cx } from "../lib/utils";

// A pill-shaped toggle between a few options.
//
// When there are more options than fit (the admin has nine, on a phone), the strip scrolls
// sideways instead of hiding the rest: the active pill is scrolled into view on mount and whenever
// it changes, and the edge that still has more behind it carries a fade and a chevron. A selected
// tab you cannot see is not selected as far as the person holding the phone is concerned.
export default function Segmented({ options, value, onChange, label }) {
  const stripRef = useRef(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const el = stripRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setEdges({ left: el.scrollLeft > 2, right: max > 2 && el.scrollLeft < max - 2 });
  }, []);

  useEffect(() => {
    const el = stripRef.current;
    if (!el) return undefined;
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      el.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [measure, options.length]);

  useEffect(() => {
    const el = stripRef.current;
    const pill = el?.querySelector('[aria-selected="true"]');
    if (!el || !pill) return;
    const stripRect = el.getBoundingClientRect();
    const pillRect = pill.getBoundingClientRect();
    const delta = pillRect.left - stripRect.left - (stripRect.width - pillRect.width) / 2;
    el.scrollBy({ left: delta, behavior: "smooth" });
  }, [value, options.length]);

  return (
    <div className="relative">
      <div ref={stripRef} className="overflow-x-auto">
        <div
          role="tablist"
          aria-label={label}
          className="inline-flex w-max rounded-full border border-border bg-card p-1"
        >
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="tab"
              aria-selected={value === o.value}
              onClick={() => onChange(o.value)}
              className={cx(
                "shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition",
                value === o.value
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {o.label}
              {o.badge > 0 && (
                <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-semibold leading-5 text-white">
                  {o.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {edges.left && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-9 bg-gradient-to-r from-background via-background/80 to-transparent">
          <ChevronLeft className="absolute left-0.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        </div>
      )}
      {edges.right && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-9 bg-gradient-to-l from-background via-background/80 to-transparent">
          <ChevronRight className="absolute right-0.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        </div>
      )}
    </div>
  );
}
