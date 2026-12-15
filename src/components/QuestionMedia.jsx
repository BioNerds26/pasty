// src/components/QuestionMedia.jsx
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ChevronUp,
  Image as ImageIcon,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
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
    isTable: /table/i.test(url),
  }));
}

function findMatchingMedia(part, media) {
  if (!media?.length) return null;
  const wantsTable = /^table/i.test(part);
  const digits = part.match(/\d+(?:\.\d+)?/)?.[0] || "";
  const major = digits.split(".")[0];

  const pool = media.filter((m) => (wantsTable ? m.isTable : !m.isTable));
  if (!pool.length) return null;

  const exact = pool.find(
    (m) =>
      digits &&
      (m.label.includes(digits) ||
        m.url.includes(digits.replace(".", "_")) ||
        m.url.includes(digits))
  );
  if (exact) return exact;

  const majorMatch = pool.find((m) => major && m.label.includes(major));
  if (majorMatch) return majorMatch;

  if (!wantsTable && pool.length === 1) return pool[0];

  return null;
}

/** يحوّل <br> لسطر جديد وأي Fig./Table موجودة صورتها فعلاً لزرار يفتحها جوه السؤال */
export function RichStemText({ text, media = [], onSelectMedia, className }) {
  const cleaned = cleanStemBreaks(text);
  if (!cleaned) return null;

  if (!media.length || !onSelectMedia) {
    return <p className={cx("whitespace-pre-wrap", className)}>{cleaned}</p>;
  }

  const parts = cleaned.split(REF_REGEX);
  return (
    <p className={cx("whitespace-pre-wrap", className)}>
      {parts.map((part, idx) => {
        if (idx % 2 === 1) {
          const matched = findMatchingMedia(part, media);
          if (!matched) return <span key={idx}>{part}</span>;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectMedia(matched)}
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

/** صندوق عرض الصورة جوه السؤال نفسه مع Zoom داخلي ومعالجة نظيفة لأخطاء التحميل */
export function InlineImageBox({ item, compactHeight = false, onHide = null }) {
  const [zoomed, setZoomed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    setZoomed(false);
    setFailed(false);
    setRetryKey(0);
  }, [item?.url]);

  if (!item) return null;

  const src =
    retryKey > 0
      ? `${item.url}${item.url.includes("?") ? "&" : "?"}r=${retryKey}`
      : item.url;

  if (failed) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <AlertTriangle className="size-4 shrink-0 text-amber-500" />
          <span>
            <strong className="text-foreground">{item.label}</strong> couldn't be loaded.
          </span>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setRetryKey((k) => k + 1);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 font-medium text-foreground hover:bg-muted"
          >
            <RotateCcw className="size-3.5" /> Retry
          </button>
          {onHide && (
            <button
              type="button"
              onClick={onHide}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ChevronUp className="size-3.5" /> Hide
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border/70 bg-white">
      <div
        onClick={() => setZoomed((z) => !z)}
        className={cx(
          "relative cursor-zoom-in p-2 sm:p-3",
          zoomed && "cursor-zoom-out overflow-auto"
        )}
      >
        <img
          src={src}
          alt={item.label}
          loading="lazy"
          onError={() => {
            console.warn("[Pasty] Image failed to load:", item.url);
            setFailed(true);
          }}
          className={cx(
            "mx-auto object-contain transition-all duration-200",
            zoomed
              ? "max-h-none w-[165%] max-w-none sm:w-[140%]"
              : compactHeight
                ? "max-h-56 w-auto max-w-full"
                : "max-h-80 w-auto max-w-full sm:max-h-96"
          )}
        />
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border/50 bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{item.label}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium text-primary hover:bg-primary/10"
          >
            {zoomed ? (
              <>
                <ZoomOut className="size-3.5" /> Fit
              </>
            ) : (
              <>
                <ZoomIn className="size-3.5" /> Zoom
              </>
            )}
          </button>
          {onHide && (
            <button
              type="button"
              onClick={onHide}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ChevronUp className="size-3.5" /> Hide
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * عارض الصور جوه السؤال:
 * - لو صورة واحدة: تتعرض مباشرة وكاملة.
 * - لو صورتين أو أكتر: تظهر مصغّرات، وكل صورة بتفتح وتتقفل بشكل مستقل (ممكن أكتر من صورة يبقوا مفتوحين مع بعض للمقارنة).
 */
export function InlineMediaViewer({
  media = [],
  openUrls = null,
  onToggleMedia = null,
  className,
}) {
  const [internalUrls, setInternalUrls] = useState([]);
  const [failedThumbs, setFailedThumbs] = useState(() => new Set());

  if (!media.length) return null;

  // حالة الصورة الواحدة: عرض مباشر فوراً
  if (media.length === 1) {
    return (
      <div className={className}>
        <InlineImageBox item={media[0]} />
      </div>
    );
  }

  // حالة صورتين فأكثر: فتح مستقل لأي عدد من الصور
  const currentUrls = onToggleMedia ? openUrls || [] : internalUrls;
  const openItems = media.filter((m) => currentUrls.includes(m.url));

  function handleToggle(item) {
    if (onToggleMedia) {
      onToggleMedia(item);
    } else {
      setInternalUrls((prev) =>
        prev.includes(item.url)
          ? prev.filter((u) => u !== item.url)
          : [...prev, item.url]
      );
    }
  }

  return (
    <div className={cx("space-y-3", className)}>
      <div className="flex flex-wrap gap-2">
        {media.map((item) => {
          const isOpen = currentUrls.includes(item.url);
          const thumbBroken = failedThumbs.has(item.url);

          return (
            <button
              key={item.url}
              type="button"
              aria-expanded={isOpen}
              onClick={() => handleToggle(item)}
              className={cx(
                "inline-flex items-center gap-2.5 rounded-xl border p-1.5 pr-3 text-left transition",
                isOpen
                  ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                  : "border-border/70 bg-card hover:border-primary/50 hover:bg-accent/50"
              )}
            >
              <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/60 bg-white">
                {thumbBroken ? (
                  <AlertTriangle className="size-4 text-amber-500" />
                ) : (
                  <img
                    src={item.url}
                    alt={item.label}
                    loading="lazy"
                    onError={() =>
                      setFailedThumbs((prev) => new Set(prev).add(item.url))
                    }
                    className="size-full object-contain p-0.5"
                  />
                )}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-foreground sm:text-sm">
                  {item.label}
                </div>
                <div className="text-[11px] text-primary">
                  {isOpen ? "Tap to hide" : "Tap to view"}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {openItems.length > 0 && (
        <div className={cx("grid gap-3", openItems.length >= 2 && "sm:grid-cols-2")}>
          {openItems.map((item) => (
            <InlineImageBox
              key={item.url}
              item={item}
              onHide={() => handleToggle(item)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** أزرار مضغوطة للشريط اللازق أثناء الـ Scroll — بتفتح صورة واحدة في المرة عشان مياكلش الشاشة */
export function StickyMediaChips({ media = [], activeUrl = null, onToggleMedia }) {
  if (!media.length) return null;

  return (
    <div className="flex flex-wrap gap-1.5">
      {media.map((item) => {
        const isOpen = activeUrl === item.url;
        return (
          <button
            key={item.url}
            type="button"
            aria-expanded={isOpen}
            onClick={() => onToggleMedia(item)}
            className={cx(
              "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition",
              isOpen
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border/70 bg-background text-foreground hover:border-primary/50 hover:bg-muted"
            )}
          >
            <ImageIcon className="size-3.5 shrink-0" />
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
