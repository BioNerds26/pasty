// src/components/QuestionMedia.jsx
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ChevronUp,
  Image as ImageIcon,
  RotateCcw,
} from "lucide-react";
import { cx } from "../lib/utils";
import {
  cleanStemBreaks,
  inferMediaLabel,
  normalizeMediaList,
  chipTarget,
  stemSegments,
} from "../lib/stemSegments";

// The stem's split into plain text and figure chips lives in src/lib/stemSegments.js, where it can
// be tested without a browser. Re-exported here because every caller already imports it from here.
export { cleanStemBreaks, inferMediaLabel, normalizeMediaList };

// A sentence carrying a chemical arrow is a formula, not prose. In an RTL paragraph its neutral
// marks — the dots of a blank, the plus between terms — take the paragraph's direction and jump to
// the wrong side, and the arrow itself can end up reversed. Isolating just those sentences keeps
// the Arabic around them in its own direction while the formula reads left to right.
const ARROW = /[\u2192\u21cc\u2194\u2190]/;

function withIsolatedFormulas(text) {
  const parts = String(text).split(/(?<=[.\u061f!?])\s+/);
  if (!parts.some((part) => ARROW.test(part))) return text;
  return parts.map((part, index) => (
    <span key={index}>
      {index > 0 ? " " : null}
      {ARROW.test(part) ? (
        <bdi dir="ltr" style={{ unicodeBidi: "isolate" }}>
          {part}
        </bdi>
      ) : (
        part
      )}
    </span>
  ));
}

/** يحوّل <br> لسطر جديد وأي Fig./Table موجودة صورتها فعلاً لزرار يفتحها جوه السؤال */
export function RichStemText({ text, media = [], onSelectMedia, className }) {
  const cleaned = cleanStemBreaks(text);
  if (!cleaned) return null;

  if (!media.length || !onSelectMedia) {
    return <p className={cx("whitespace-pre-wrap", className)}>{withIsolatedFormulas(cleaned)}</p>;
  }

  return (
    <p className={cx("whitespace-pre-wrap", className)}>
      {stemSegments(text, media).map((segment, idx) => {
        if (segment.type === "text") return <span key={idx}>{segment.text}</span>;
        // The chip and the punctuation that follows it are one unbreakable piece: a full stop that
        // wraps on its own reads as a stray mark at the start of the next line.
        return (
          <span key={idx} className="whitespace-nowrap">
            {/* The pill sits ON the sentence's baseline, with no right margin, so the full stop that
                follows belongs to the sentence: it starts immediately after the pill and shares its
                baseline instead of floating in a gap beside it. */}
            <button
              type="button"
              onClick={() => onSelectMedia(chipTarget(segment))}
              className="relative ml-0.5 mr-0 inline rounded-md bg-primary/10 py-0.5 pl-6 pr-0.5 text-[0.92em] font-semibold text-primary transition hover:bg-primary/20"
            >
              {/* Everything here is inline on purpose. The pill used to be a flex box, and a flex
                  box does not share the baseline of the text around it: the full stop after it ended
                  up on a different baseline from the sentence it belongs to, which is the defect that
                  survived two fixes. An inline box cannot do that. There is no whitespace between the
                  pill and the punctuation, so there is no break opportunity either. */}
              <ImageIcon className="absolute left-1.5 top-1/2 size-3.5 -translate-y-1/2" />
              {segment.text}
            </button>
            {segment.trailing ? <span>{segment.trailing}</span> : null}
          </span>
        );
      })}
    </p>
  );
}

/** صندوق عرض الصورة جوه السؤال نفسه مع Zoom داخلي ومعالجة نظيفة لأخطاء التحميل */
import FigureViewer from "./FigureViewer";

export function InlineImageBox({ item, compactHeight = false, onHide = null }) {
  const [viewerOpen, setViewerOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    setViewerOpen(false);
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
      <div className="relative p-2 sm:p-3">
        {/* Tapping the figure opens it full screen. Before this the card carried a zoom state that
            nothing ever set, so a portrait diagram was stuck at about 235 px wide on a phone and the
            grid the answer is read off was unreadable. */}
        <button
          type="button"
          onClick={() => setViewerOpen(true)}
          aria-label={`Open ${item.label} full screen`}
          className="tap block w-full cursor-zoom-in"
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
              "mx-auto object-contain",
              compactHeight ? "max-h-56 w-auto max-w-full" : "h-auto w-full max-w-full max-h-[min(45vh,420px)]"
            )}
          />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border/50 bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">
          {item.label}
          <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">tap to zoom</span>
        </span>
        <div className="flex items-center gap-1">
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

      {viewerOpen && <FigureViewer item={{ ...item, url: src }} onClose={() => setViewerOpen(false)} />}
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

  // صورتين فأكثر: أول صورتين بيتعرضوا كاملين تحت بعض، لأن أسئلة كتير بتحتاج المفتاح والصورة مع بعض
  // (زي مفتاح ثنائي التفرع وصورة ست طيور). الباقي مصغّر بيتفتح بالضغط. قبل كده كانوا كلهم 38 بكسل.
  const fullCount = Math.min(2, media.length);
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
        {media.map((item, i) => {
          if (i < fullCount) {
            return <InlineImageBox key={item.url} item={item} />;
          }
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
