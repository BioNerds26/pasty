// src/components/QuestionMedia.jsx
import { useEffect, useState } from "react";
import { Image as ImageIcon, Pin, PinOff, X, ZoomIn, ZoomOut } from "lucide-react";
import { cx } from "../lib/utils";

const REF_REGEX = /\b((?:Fig(?:ure)?\.?|Table)\s*\d+(?:\.\d+)?)\b/gi;

export function cleanStemBreaks(text) {
  return String(text ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function inferMediaLabel(url, index = 0) {
  const str = String(url || "");
  const fig = str.match(/fig(?:ure)?[_-]?(\d+)(?:[_-](\d+))?/i);
  if (fig) return fig[2] ? `Fig. ${fig[1]}.${fig[2]}` : `Fig. ${fig[1]}`;
  const tbl = str.match(/table[_-]?(\d+)(?:[_-](\d+))?/i);
  if (tbl) return tbl[2] ? `Table ${tbl[1]}.${tbl[2]}` : `Table ${tbl[1]}`;
  return index === 0 ? "Diagram" : `Figure ${index + 1}`;
}

export function normalizeMediaList(urls = [], excludeUrl = null) {
  const unique = Array.from(new Set((urls || []).filter(Boolean))).filter(
    (u) => !excludeUrl || u !== excludeUrl
  );
  return unique.map((url, idx) => ({
    url,
    label: inferMediaLabel(url, idx),
  }));
}

/** يحوّل <br> لسطر جديد وأي Fig. X.X جوه النص لزرار يفتح الصورة */
export function RichStemText({ text, media = [], onOpenMedia, className }) {
  const cleaned = cleanStemBreaks(text);
  if (!cleaned) return null;

  if (!media.length || !onOpenMedia) {
    return <p className={cx("whitespace-pre-wrap", className)}>{cleaned}</p>;
  }

  const parts = cleaned.split(REF_REGEX);
  return (
    <p className={cx("whitespace-pre-wrap", className)}>
      {parts.map((part, idx) => {
        if (idx % 2 === 1) {
          // نطابق الرقم مع الصورة المناسبة وإلا نفتح أول صورة
          const digits = part.match(/\d+(?:\.\d+)?/)?.[0];
          const matched =
            media.find((m) => digits && m.label.includes(digits)) || media[0];
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onOpenMedia(matched)}
              className="mx-0.5 inline-flex items-center gap-1 rounded-md bg-primary/10 px-1.5 py-0.5 text-[0.92em] font-semibold text-primary transition hover:bg-primary/20"
            >
              <ImageIcon className="size-3.5 shrink-0" />
              {part}
            </button>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </p>
  );
}

/** أزرار الصور المصغّرة جوه السؤال أو الحاضنة */
export function MediaTray({ media = [], onOpenMedia, compact = false }) {
  if (!media.length) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {media.map((item) => (
        <button
          key={item.url}
          type="button"
          onClick={() => onOpenMedia(item)}
          className={cx(
            "group inline-flex items-center gap-2.5 rounded-xl border border-border/70 bg-card text-left transition hover:border-primary/50 hover:bg-accent/50",
            compact ? "px-2.5 py-1.5" : "p-2 pr-3.5"
          )}
        >
          {!compact && (
            <img
              src={item.url}
              alt={item.label}
              loading="lazy"
              className="size-11 rounded-lg border border-border/60 bg-white object-contain p-0.5"
            />
          )}
          {compact && <ImageIcon className="size-3.5 shrink-0 text-primary" />}
          <div className="min-w-0">
            <div className={cx("font-semibold text-foreground", compact ? "text-xs" : "text-sm")}>
              {item.label}
            </div>
            {!compact && (
              <div className="text-[11px] text-primary group-hover:underline">
                Tap to zoom
              </div>
            )}
          </div>
        </button>
      ))}
    </div>
  );
}

/** عارض الصورة بملء الشاشة + خيار التثبيت المؤقت (Pin) */
export function ImageLightbox({ item, pinned, onPinToggle, onClose }) {
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    setZoom(1);
  }, [item?.url]);

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/85 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        className="mx-auto flex w-full max-w-4xl items-center justify-between gap-2 pb-3 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="truncate text-sm font-semibold">{item.label}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))}
            className="inline-flex size-9 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
            aria-label="Zoom out"
          >
            <ZoomOut className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, +(z + 0.5).toFixed(1)))}
            className="inline-flex size-9 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
            aria-label="Zoom in"
          >
            <ZoomIn className="size-4" />
          </button>
          {onPinToggle && (
            <button
              type="button"
              onClick={() => {
                onPinToggle(item);
                onClose();
              }}
              className={cx(
                "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition",
                pinned ? "bg-primary text-primary-foreground" : "bg-white/15 hover:bg-white/25"
              )}
            >
              {pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
              {pinned ? "Unpin" : "Pin to top"}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-9 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
        </div>
      </div>

      <div
        className="mx-auto flex flex-1 w-full max-w-4xl items-center justify-center overflow-auto rounded-2xl bg-white p-3"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={item.url}
          alt={item.label}
          style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
          className="max-h-[78vh] max-w-full object-contain transition-transform duration-150"
        />
      </div>
    </div>
  );
}