// src/components/QuestionGroupContainer.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ChevronDown, ChevronUp, PinOff } from "lucide-react";
import { normalizeCompleteTableOptions } from "../lib/completeTable";
import { cx } from "../lib/utils";
import {
  cleanStemBreaks,
  ImageLightbox,
  MediaTray,
  normalizeMediaList,
  RichStemText,
} from "./QuestionMedia";

export default function QuestionGroupContainer({
  questions,
  startIndex,
  examRunning = false,
  renderPart,
}) {
  const first = questions[0];
  const headerRef = useRef(null);
  const [compactSticky, setCompactSticky] = useState(false);
  const [introExpanded, setIntroExpanded] = useState(false);
  const [lightboxItem, setLightboxItem] = useState(null);
  const [pinnedItem, setPinnedItem] = useState(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  // مراقبة اختفاء المقدمة من الشاشة عشان الشريط المنكمش يظهر وقتها بس
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setCompactSticky(!entry.isIntersecting),
      { rootMargin: "-72px 0px 0px 0px", threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // تصغير الرسمة المثبتة تلقائياً لما كيبورد الموبايل يفتح
  useEffect(() => {
    const onFocusIn = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") {
        setKeyboardOpen(true);
      }
    };
    const onFocusOut = () => setKeyboardOpen(false);
    window.addEventListener("focusin", onFocusIn);
    window.addEventListener("focusout", onFocusOut);
    return () => {
      window.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  // تجميع وإزالة تكرار الصور المشتركة على مستوى المجموعة
  const { sharedMedia, sharedUrlSet } = useMemo(() => {
    const excludedTableUrls = new Set(
      questions
        .filter((q) => q.format === "complete_table")
        .map((q) => normalizeCompleteTableOptions(q.options).sourceTableImage)
        .filter(Boolean)
    );

    const urlCounts = new Map();
    questions.forEach((q) => {
      const seenInQ = new Set(q.stem_image_urls || []);
      seenInQ.forEach((u) => {
        if (!excludedTableUrls.has(u)) {
          urlCounts.set(u, (urlCounts.get(u) || 0) + 1);
        }
      });
    });

    // أي صورة ظهرت في أكتر من جزئية (أو في الجزئية الأولى مع وجود shared_stem) تطلع فوق مرة واحدة
    const sharedUrls = [];
    urlCounts.forEach((cnt, url) => {
      if (cnt > 1 || (questions.length > 1 && first.shared_stem && (first.stem_image_urls || []).includes(url))) {
        sharedUrls.push(url);
      }
    });

    return {
      sharedMedia: normalizeMediaList(sharedUrls),
      sharedUrlSet: new Set(sharedUrls),
    };
  }, [questions, first]);

  const totalMarks = questions.reduce((sum, q) => sum + (Number(q.max_marks) || 0), 0);
  const sharedStem = cleanStemBreaks(first.shared_stem);
  const qLabel = first.question_number
    ? `Question ${first.question_number}`
    : `Question ${startIndex + 1}`;

  // إزاحة الشريط اللازق عشان ميركبش فوق الـ Navbar أو شريط تايمر الامتحان
  const stickyTopClass = examRunning ? "top-32" : "top-16";

  return (
    <div className="mx-auto w-full max-w-3xl rounded-2xl border border-border/70 border-t-4 border-t-primary bg-muted/45 p-2.5 sm:p-4">
      {/* 1. الشريط المنكمش المحبوس جوه الحاضنة بس */}
      {compactSticky && (sharedStem || sharedMedia.length > 0) && (
        <div
          className={cx(
            "sticky z-20 -mx-2.5 mb-3 border-b border-border/70 bg-card/95 px-3 py-2 shadow-sm backdrop-blur-md sm:-mx-4 sm:px-4",
            stickyTopClass
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
                {qLabel}
              </span>
              {sharedStem && (
                <button
                  type="button"
                  onClick={() => setIntroExpanded((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-border/60 bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
                >
                  <BookOpen className="size-3.5 text-primary" />
                  Intro
                  {introExpanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                </button>
              )}
            </div>
            <MediaTray media={sharedMedia} onOpenMedia={setLightboxItem} compact />
          </div>

          {introExpanded && sharedStem && (
            <div className="mt-2 max-h-40 overflow-y-auto rounded-xl border border-border/60 bg-background p-3 text-xs leading-relaxed text-foreground">
              <RichStemText text={sharedStem} media={sharedMedia} onOpenMedia={setLightboxItem} />
            </div>
          )}

          {/* الرسمة المثبتة مؤقتاً (بتنكمش لو الكيبورد فتح) */}
          {pinnedItem && !keyboardOpen && (
            <div className="relative mt-2 rounded-xl border border-primary/40 bg-white p-2">
              <button
                type="button"
                onClick={() => setPinnedItem(null)}
                className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-lg bg-black/75 px-2 py-1 text-[11px] font-medium text-white hover:bg-black"
              >
                <PinOff className="size-3" /> Unpin
              </button>
              <img
                src={pinnedItem.url}
                alt={pinnedItem.label}
                onClick={() => setLightboxItem(pinnedItem)}
                className="mx-auto max-h-44 cursor-zoom-in object-contain"
              />
            </div>
          )}
        </div>
      )}

      {/* 2. راس السؤال الكبير (المقدمة المشتركة + أزرار الصور) */}
      <div ref={headerRef} className="mb-3 px-1.5 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
              {qLabel}
            </h2>
            <span className="rounded-full bg-card px-2.5 py-0.5 text-xs font-medium text-muted-foreground border border-border/60">
              {questions.length} parts · {totalMarks} {totalMarks === 1 ? "mark" : "marks"}
            </span>
          </div>
        </div>

        {sharedStem && (
          <RichStemText
            text={sharedStem}
            media={sharedMedia}
            onOpenMedia={setLightboxItem}
            className="mt-2.5 text-sm leading-relaxed text-foreground sm:text-base"
          />
        )}

        {sharedMedia.length > 0 && (
          <div className="mt-3">
            <MediaTray media={sharedMedia} onOpenMedia={setLightboxItem} />
          </div>
        )}
      </div>

      {/* 3. الكروت المتتالية للجزئيات (Stacked Cards) */}
      <div className="space-y-4">
        {questions.map((q, offset) =>
          renderPart(q, startIndex + offset, {
            inGroup: true,
            sharedMedia,
            sharedUrlSet,
            onOpenGroupMedia: setLightboxItem,
          })
        )}
      </div>

      <ImageLightbox
        item={lightboxItem}
        pinned={pinnedItem?.url === lightboxItem?.url}
        onPinToggle={(item) =>
          setPinnedItem((prev) => (prev?.url === item.url ? null : item))
        }
        onClose={() => setLightboxItem(null)}
      />
    </div>
  );
}