import { useEffect, useState } from "react";

// The visual viewport is what the student can actually see. The layout viewport is what the page was
// laid out at. At scale 1 they are the same, and every measurement we take in Chromium agrees, which
// is why a bar or a header that resolves against the layout viewport looks correct in every test and
// runs off the glass on a phone that is pinched in.
//
// Anything pinned to an edge of the screen reads this instead of assuming the two are equal. It
// returns null when the browser has no visualViewport (or the page is not zoomed), and callers fall
// back to their normal layout, so nothing can end up zero-width.
export function useVisualViewport() {
  const [viewport, setViewport] = useState(null);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const sync = () =>
      setViewport({
        width: Math.round(vv.width),
        left: Math.round(vv.offsetLeft),
        bottom: Math.round(window.innerHeight - vv.height - vv.offsetTop),
      });
    sync();
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    window.addEventListener("resize", sync);
    return () => {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);

  return viewport;
}

// The style for something pinned across the width of the screen. At scale 1 this is width: 100% and
// no offset, so a student who never pinches sees exactly what they saw before.
export function edgeStyle(viewport, kind = "fixed") {
  if (!viewport) return undefined;
  if (kind === "sticky") {
    return { width: `${viewport.width}px`, marginLeft: `${viewport.left}px`, marginRight: "auto" };
  }
  return { width: `${viewport.width}px`, left: `${viewport.left}px`, right: "auto", bottom: `${viewport.bottom}px` };
}
