// TEMPORARY: the width diagnostic, shown to admins only so he can open the session he is already in.
// Six lines about the viewport and the column, then three lines hunting the thing that makes the
// document 461 wide when nothing is: boxes whose content escapes (invisible to getBoundingClientRect),
// the three furthest right edges, and body/html scrollWidth. Last line prints the bottom nav and the
// header, both of which carry a width measured from window.visualViewport.
// Monospace on white, fixed to the top, refreshes on resize and scroll.
// Remove this file and its one import and one line when the measurement is done.
import { useEffect, useState } from "react";

const OWN = "[data-width-diag]";

// Short name for an element: tag, id, first class token.
function brief(el) {
  if (!el) return "none";
  const cls = String(el.className || "").trim().split(/\s+/).filter(Boolean)[0] || "";
  return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${cls ? `.${cls}` : ""}`;
}

function list(items, empty) {
  if (!items.length) return empty;
  return items.map((s) => s).join("  |  ");
}

function read() {
  const vv = window.visualViewport;
  const main = document.querySelector("main");
  const wrap = document.querySelector("[data-session-column]") || document.querySelector("main > div");
  const wr = wrap ? wrap.getBoundingClientRect() : null;
  const ws = wrap ? getComputedStyle(wrap) : null;
  const ms = main ? getComputedStyle(main) : null;

  const all = [...document.querySelectorAll("body *")].filter((el) => !el.closest(OWN));

  // Boxes whose own rect is inside the screen but whose content spills out. getBoundingClientRect
  // cannot see this, which is why the widest-rect scan came back with #root at 393 while the
  // document is 461 wide. Only overflow-x: visible can widen the page; a scroller clips its own.
  const spill = all
    .filter((el) => getComputedStyle(el).overflowX === "visible")
    .map((el) => ({ el, d: el.scrollWidth - el.clientWidth }))
    .filter((o) => o.d > 0)
    .sort((a, b) => b.d - a.d)
    .slice(0, 3)
    .map((o) => `${brief(o.el)} +${o.d} sw ${o.el.scrollWidth} cw ${o.el.clientWidth}`);

  // The three furthest right edges, skipping anything inside a horizontal scroller, since that
  // cannot widen the page. The exception is a fixed element: an ancestor's overflow-x does not clip
  // it, so a bar left over-wide from a stale visual-viewport measurement does widen the page, and
  // skipping it would hide the very thing we are hunting.
  const isFixed = (el) => getComputedStyle(el).position === "fixed";
  const inScroller = (el) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const ox = getComputedStyle(a).overflowX;
      if (ox === "auto" || ox === "scroll" || ox === "hidden" || ox === "clip") return true;
    }
    return false;
  };
  const right = all
    .map((el) => ({ el, r: el.getBoundingClientRect() }))
    .filter((o) => o.r.width >= 8 && o.r.height >= 8 && (isFixed(o.el) || !inScroller(o.el)))
    .sort((a, b) => b.r.right - a.r.right)
    .slice(0, 3)
    .map((o) => `${brief(o.el)} right ${Math.round(o.r.right)} sw ${o.el.scrollWidth}`);

  // The bar and the header both size themselves from the visual viewport. If either was set while
  // the page was zoomed out and never re-measured, it alone holds the document wide.
  const nav = document.querySelector('nav[aria-label="Main"]');
  const head = document.querySelector("header.sticky") || document.querySelector("header");
  const widths = (el, name) => {
    if (!el) return `${name} none`;
    const inline = el.style.width || "-";
    return `${name} inline ${inline} computed ${getComputedStyle(el).width}`;
  };

  return [
    `iw ${window.innerWidth}  cw ${document.documentElement.clientWidth}  sw ${document.documentElement.scrollWidth}`,
    `vv ${vv ? Math.round(vv.width) : "none"}  scale ${vv ? vv.scale.toFixed(2) : "-"}  offsetLeft ${vv ? Math.round(vv.offsetLeft) : "-"}`,
    `scrollLeft ${document.scrollingElement ? Math.round(document.scrollingElement.scrollLeft) : "-"}`,
    `wrap ${wr ? `x ${Math.round(wr.x)}  w ${Math.round(wr.width)}` : "not found"}`,
    `wrap pad ${ws ? `${ws.paddingLeft} ${ws.paddingRight}` : "-"}`,
    `main pad ${ms ? `${ms.paddingLeft} ${ms.paddingRight}` : "-"}`,
    `spill ${list(spill, "none")}`,
    `right ${list(right, "none")}`,
    `body sw ${document.body.scrollWidth}  html sw ${document.documentElement.scrollWidth}`,
    `${widths(nav, "nav")}  |  ${widths(head, "header")}`,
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
      data-width-diag="1"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 9999,
        background: "#ffffff",
        color: "#000000",
        font: "11px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace",
        padding: "5px 6px",
        whiteSpace: "pre-wrap",
        overflowX: "hidden",
        borderBottom: "2px solid #000",
      }}
    >
      {lines.join("\n")}
    </div>
  );
}
