// TEMPORARY: the width diagnostic. Rendered only when the URL carries ?diag=1, so no student sees it.
// Six lines, monospace, black on white, fixed to the top so a phone screenshot captures it whole.
// Remove this file and its one import when the measurement is done.
import { useEffect, useState } from "react";

function read() {
  const vv = window.visualViewport;
  const main = document.querySelector("main");
  const wrap =
    document.querySelector("[data-session-column]") ||
    document.querySelector("main > div");
  const wr = wrap ? wrap.getBoundingClientRect() : null;
  const ws = wrap ? getComputedStyle(wrap) : null;
  const ms = main ? getComputedStyle(main) : null;
  return [
    `iw ${window.innerWidth}  cw ${document.documentElement.clientWidth}  sw ${document.documentElement.scrollWidth}`,
    `vv ${vv ? Math.round(vv.width) : "none"}  scale ${vv ? vv.scale.toFixed(2) : "-"}  offsetLeft ${vv ? Math.round(vv.offsetLeft) : "-"}`,
    `scrollingElement.scrollLeft ${document.scrollingElement ? Math.round(document.scrollingElement.scrollLeft) : "-"}`,
    `wrap ${wr ? `x ${Math.round(wr.x)}  w ${Math.round(wr.width)}` : "not found"}`,
    `wrap pad ${ws ? `${ws.paddingLeft} ${ws.paddingRight}` : "-"}`,
    `main pad ${ms ? `${ms.paddingLeft} ${ms.paddingRight}` : "-"}`,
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
