// src/components/FigureViewer.jsx
//
// A figure, full screen, with pinch to zoom.
//
// The bank is full of questions whose answer is read off the diagram: a 60 mm grid, a table of results,
// a labelled cell. In the question card the figure is capped at 45vh, so a portrait diagram cannot be
// much more than 235 px wide on a 392 px phone, and there was no way to make it bigger. That is the
// difference between a hard question and an impossible one.
//
// What it does:
//   - opens over everything, with the page behind it locked so the article does not scroll underneath
//   - one finger pans when zoomed, two fingers pinch, double tap toggles fit / 2.5x
//   - the pan is clamped to the image's own edges, so the middle of a diagram cannot be dragged away
//   - closes on the button, on the backdrop, on Escape, or on a downward swipe when it is not zoomed
//
// What it does NOT do: capture touches that are not on it. It exists only while open, so a tick table's
// sideways swipe underneath is untouched.
import { useCallback, useEffect, useRef, useState } from "react";
import { Minus, Plus, X } from "lucide-react";

import { clampPan, clampScale, distance, pinchScale } from "../lib/zoomMath";

const DOUBLE_TAP_SCALE = 2.5;

export default function FigureViewer({ item, onClose }) {
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [size, setSize] = useState({ vw: 0, vh: 0, iw: 0, ih: 0 });
  const stageRef = useRef(null);
  const imgRef = useRef(null);
  const pointers = useRef(new Map());
  const pinch = useRef(null);
  const drag = useRef(null);
  const lastTap = useRef(0);

  const measure = useCallback(() => {
    const stage = stageRef.current;
    const img = imgRef.current;
    if (!stage || !img) return;
    const sr = stage.getBoundingClientRect();
    setSize({ vw: sr.width, vh: sr.height, iw: img.clientWidth, ih: img.clientHeight });
  }, []);

  // Safari's own pinch. iOS does not reliably deliver two-finger pointer events to a page that has
  // not asked for them, and the browser's page zoom would fight the figure anyway, so the viewer
  // listens for the gesture events Safari does send and does the scaling itself. Without this, a
  // student who pinches gets nothing at all, and someone who pinches and gets nothing does not go
  // looking for a button.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    let base = 1;
    const onStart = (e) => {
      base = scale;
      e.preventDefault();
    };
    const onChange = (e) => {
      e.preventDefault();
      const next = clampScale(base * e.scale);
      setScale(next);
      setPan((p) => clampPan({ x: p.x, y: p.y, scale: next, ...size }));
    };
    const onEnd = (e) => e.preventDefault();
    stage.addEventListener("gesturestart", onStart);
    stage.addEventListener("gesturechange", onChange);
    stage.addEventListener("gestureend", onEnd);
    return () => {
      stage.removeEventListener("gesturestart", onStart);
      stage.removeEventListener("gesturechange", onChange);
      stage.removeEventListener("gestureend", onEnd);
    };
  }, [scale, size]);

  useEffect(() => {
    if (!item) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    measure();
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", measure);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", measure);
    };
  }, [item, measure, onClose]);

  if (!item) return null;

  function applyScale(next, anchor = { x: 0, y: 0 }) {
    const s = clampScale(next);
    setScale(s);
    setPan((p) =>
      clampPan({ x: p.x + anchor.x, y: p.y + anchor.y, scale: s, ...size })
    );
  }

  function onPointerDown(e) {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { startScale: scale, startDistance: distance(a, b) };
      drag.current = null;
      return;
    }
    if (pointers.current.size === 1) {
      drag.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
      // double tap toggles between fitted and readable
      const now = Date.now();
      if (now - lastTap.current < 300) {
        applyScale(scale > 1.05 ? 1 : DOUBLE_TAP_SCALE);
        drag.current = null;
      }
      lastTap.current = now;
    }
  }

  function onPointerMove(e) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pinch.current && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const s = pinchScale(pinch.current.startScale, pinch.current.startDistance, distance(a, b));
      setScale(s);
      setPan((p) => clampPan({ x: p.x, y: p.y, scale: s, ...size }));
      return;
    }

    if (drag.current && scale > 1.01) {
      const dx = e.clientX - drag.current.x;
      const dy = e.clientY - drag.current.y;
      setPan(clampPan({ x: drag.current.panX + dx, y: drag.current.panY + dy, scale, ...size }));
    }
  }

  function onPointerUp(e) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size === 0) {
      // a downward swipe while fitted closes the viewer, the way a sheet closes
      if (scale <= 1.01 && drag.current) {
        const dy = e.clientY - drag.current.y;
        if (dy > 90) onClose?.();
      }
      drag.current = null;
    }
  }

  return (
    <div
      className="fixed inset-0 z-[120] flex flex-col"
      /* Inline, not a utility class: the utility did not paint, and a viewer you can see the
         question through is worse than no viewer. */
      style={{ backgroundColor: "#06090f", zIndex: 1000 }}
      role="dialog"
      aria-modal="true"
      aria-label={`${item.label}, zoomable`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2 text-white">
        <span className="truncate text-sm font-medium">{item.label}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => applyScale(scale / 1.6)}
            className="tap inline-flex size-9 items-center justify-center rounded-full bg-white/10 text-white"
          >
            <Minus className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => applyScale(scale * 1.6)}
            className="tap inline-flex size-9 items-center justify-center rounded-full bg-white/10 text-white"
          >
            <Plus className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="tap inline-flex size-9 items-center justify-center rounded-full bg-white/10 text-white"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      <div
        ref={stageRef}
        className="relative flex-1 touch-none select-none overflow-hidden"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <img
          ref={imgRef}
          src={item.url}
          alt={item.label}
          draggable={false}
          onLoad={measure}
          className="absolute left-1/2 top-1/2 max-h-full max-w-full origin-center object-contain"
          style={{
            transform: `translate(-50%, -50%) translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
            transition: pointers.current.size ? "none" : "transform 120ms ease-out",
          }}
        />
      </div>

      <p className="px-3 pb-3 text-center text-[11px] text-white/60">
        Pinch to zoom · drag to move · double tap to fit · swipe down to close
      </p>
    </div>
  );
}
