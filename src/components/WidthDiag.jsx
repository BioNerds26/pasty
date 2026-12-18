// TEMPORARY: which element is 461 wide.
// Two nowrap lines, black on white, pinned to the top, capped to the viewport with overflow hidden so
// the readout can never itself be the widest thing on the page. Read-only: it measures, it changes nothing.
// Remove this file and its one import and one line when the answer is in.
import { useEffect, useState } from "react";

const OWN = "[data-width-diag]";

function name(el) {
  const cls = String(el.className || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .join(".");
  return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${cls ? `.${cls}` : ""}`;
}

function read() {
  const de = document.documentElement;
  const cw = de.clientWidth;
  const vv = window.visualViewport;
  const base = `iw ${window.innerWidth}  cw ${cw}  sw ${de.scrollWidth}  vv ${vv ? Math.round(vv.width) : "none"}`;

  let worst = null;
  let worstWidth = -Infinity;
  let count = 0;
  for (const el of document.querySelectorAll("body *")) {
    if (el.closest(OWN)) continue;
    const w = Math.max(el.offsetWidth, el.scrollWidth);
    if (w > cw) count++;
    if (w > worstWidth) {
      worstWidth = w;
      worst = el;
    }
  }

  if (!worst || count === 0) return [`nothing wider than cw ${cw} in the DOM`, base];

  const cs = getComputedStyle(worst);
  const pos = cs.position === "fixed" ? "fx" : cs.position === "absolute" ? "ab" : cs.position === "static" ? "st" : cs.position;
  return [
    `n ${count} ${name(worst)} ow ${worst.offsetWidth} sw ${worst.scrollWidth} ${pos} w ${parseFloat(cs.width)} mw ${parseFloat(cs.minWidth)} ox ${cs.overflowX}`,
    base,
  ];
}

export default function WidthDiag() {
  const [lines, setLines] = useState(() => read());

  useEffect(() => {
    const sync = () => setLines(read());
    sync();
    window.addEventListener("resize", sync);
    window.addEventListener("scroll", sync, true);
    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener("resize", sync);
      vv.addEventListener("scroll", sync);
    }
    const t = setInterval(sync, 1000);
    return () => {
      window.removeEventListener("resize", sync);
      window.removeEventListener("scroll", sync, true);
      if (vv) {
        vv.removeEventListener("resize", sync);
        vv.removeEventListener("scroll", sync);
      }
      clearInterval(t);
    };
  }, []);

  return (
    <div
      data-width-diag="1"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 9999,
        maxWidth: "100%",
        overflow: "hidden",
        background: "#ffffff",
        color: "#000000",
        font: "600 11px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace",
        padding: "4px 6px",
        whiteSpace: "nowrap",
        borderBottom: "2px solid #000",
      }}
    >
      {lines.map((line, i) => (
        <div key={i}>{line}</div>
      ))}
    </div>
  );
}
