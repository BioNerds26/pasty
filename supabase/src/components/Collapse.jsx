import { useEffect, useState } from "react";

import { cx } from "../lib/utils";

const DURATION = 300; // ms, matches duration-300 below

// Smoothly slides its content open and closed. The content is removed from the page
// once fully closed, so a video stops playing when it is closed.
export default function Collapse({ open, children }) {
  const [mounted, setMounted] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let timer;
    let frame;
    if (open) {
      setMounted(true);
      // wait two frames so the browser sees the closed state first, then animates open
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => setExpanded(true));
      });
    } else {
      setExpanded(false);
      timer = setTimeout(() => setMounted(false), DURATION);
    }
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [open]);

  if (!mounted) return null;
  return (
    <div
      className={cx(
        "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
        expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
      )}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}
