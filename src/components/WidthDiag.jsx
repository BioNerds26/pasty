// TEMPORARY: the width diagnostic, shown to admins only so he can open the session he is already in.
// Six lines about the viewport and the column, then the widest element on the page, which is the
// thing that widens the document. Monospace on white, fixed to the top, refreshes on resize and scroll.
// Remove this file and its one import and one line when the measurement is done.
import { useEffect, useState } from "react";

function read() {
  const vv = window.visualViewport;
  const main = document.querySelector("main");
  const wrap = document.querySelector("[data-session-column]") || document.querySelector("main > div");
  const wr = wrap ? wrap.getBoundingClientRect() : null;
  const ws = wrap ? getComputedStyle(wrap) : null;
  const ms = main ? getComputedStyle(main) : null;

  // The widest thing on the page: whoever's right edge is furthest out is the one widening the document.
  // Elements inside a horizontal scroller (the question strip, a table wrapper) are skipped: they are
  // clipped by their own container and cannot widen the page, so naming one would point at an innocent.
  const inScroller = (el) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const ox = getComputedStyle(a).overflowX;
      if (ox === "auto" || ox === "scroll" || ox === "hidden" || ox === "clip") return true;
    }
    return false;
  };
  let widest = null;
  let widestRight = -Infinity;
  for (const el of document.querySelectorAll("body *")) {
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) continue;
    if (inScroller(el)) continue;
    if (r.right > widestRight) {
      widestRight = r.right;
      widest = el;
    }
  }
  const widestLine = widest
    ? (() => {
        const cls = String(widest.className || "").trim().split(/\s+/).filter(Boolean).slice(0, 2).join(".");
        const name = cls
          ? `.${cls}`
          : widest.id
            ? `#${widest.id}`
            : ` (child of ${widest.parentElement ? widest.parentElement.tagName.toLowerCase() : "?"})`;
        return `widest ${widest.tagName.toLowerCase()}${name} right ${Math.round(widestRight)} sw ${widest.scrollWidth}`;
      })()
    : "widest none";

  return [
    `iw ${window.innerWidth}  cw ${document.documentElement.clientWidth}  sw ${document.documentElement.scrollWidth}`,
    `vv ${vv ? Math.round(vv.width) : "none"}  scale ${vv ? vv.scale.toFixed(2) : "-"}  offsetLeft ${vv ? Math.round(vv.offsetLeft) : "-"}`,
    `scrollLeft ${document.scrollingElement ? Math.round(document.scrollingElement.scrollLeft) : "-"}`,
    `wrap ${wr ? `x ${Math.round(wr.x)}  w ${Math.round(wr.width)}` : "not found"}`,
    `wrap pad ${ws ? `${ws.paddingLeft} ${ws.paddingRight}` : "-"}`,
    `main pad ${ms ? `${ms.paddingLeft} ${ms.paddingRight}` : "-"}`,
    widestLine,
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
    const t = setInterval(sync, 700);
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
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 9999,
        background: "#ffffff",
        color: "#000000",
        font: "13px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace",
        padding: "6px 8px",
        whiteSpace: "pre",
        borderBottom: "2px solid #000",
      }}
    >
      {lines.join("\n")}
    </div>
  );
}
