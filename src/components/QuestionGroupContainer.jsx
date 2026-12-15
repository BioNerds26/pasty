// src/components/QuestionGroupContainer.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ChevronDown, ChevronUp } from "lucide-react";
import { normalizeCompleteTableOptions } from "../lib/completeTable";
import { paperShort, sessionLabel } from "../lib/practice";
import { cx } from "../lib/utils";
import {
  cleanStemBreaks,
  InlineImageBox,
  InlineMediaViewer,
  normalizeMediaList,
  RichStemText,
  StickyMediaChips,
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
  const [openHeaderUrls, setOpenHeaderUrls] = useState([]);
  const [stickyImageUrl, setStickyImageUrl] = useState(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  // مراقبة اختفاء المقدمة عشان الشريط المنكمش يظهر وقت النزول فقط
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

  // إخفاء درج الصورة المؤقت لو كيبورد الموبايل فتح أثناء الكتابة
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

  // تجميع وإزالة تكرار الصور المشتركة على مستوى السؤال الكبير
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

    const sharedUrls = [];
    urlCounts.forEach((cnt, url) => {
      if (
        cnt > 1 ||
        (questions.length > 1 &&
          first.shared_stem &&
          (first.stem_image_urls || []).includes(url))
      ) {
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

  const sourceLabel = first.year
    ? `${first.session ? sessionLabel(first.session) + " " : ""}${first.year}${
        first.variant ? ` · V${first.variant}` : ""
      }`
    : null;

  const stickyTopClass = examRunning ? "top-32" : "top-16";
  const activeStickyItem = sharedMedia.find((m) => m.url === stickyImageUrl) || null;

  function toggleHeaderUrl(url) {
    setOpenHeaderUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
    );
  }

  // لما الطالب يدوس على كبسولة Fig. جوه أي جزئية
  function handleOpenGroupMedia(item) {
    if (!item) return;
    if (compactSticky) {
      setStickyImageUrl((prev) => (prev === item.url ? null : item.url));
      setIntroExpanded(false);
    } else {
      if (sharedMedia.length >= 2) {
        setOpenHeaderUrls((prev) =>
          prev.includes(item.url) ? prev : [...prev, item.url]
        );
      }
      headerRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl rounded-2xl border border-border/70 border-t-4 border-t-primary bg-muted/45 p-2.5 sm:p-4">
      {/* 1. الشريط المنكمش المحبوس جوه الحاضنة — بدون Popup */}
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
                  onClick={() => {
                    setIntroExpanded((v) => !v);
                    setStickyImageUrl(null);
                  }}
                  className={cx(
                    "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition",
                    introExpanded
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border/60 bg-background text-foreground hover:bg-muted"
                  )}
                >
                  <BookOpen className="size-3.5" />
                  Intro
                  {introExpanded ? (
                    <ChevronUp className="size-3.5" />
                  ) : (
                    <ChevronDown className="size-3.5" />
                  )}
                </button>
              )}
            </div>

            <StickyMediaChips
              media={sharedMedia}
              activeUrl={stickyImageUrl}
              onToggleMedia={(item) => {
                setStickyImageUrl((prev) => (prev === item.url ? null : item.url));
                setIntroExpanded(false);
              }}
            />
          </div>

          {introExpanded && sharedStem && (
            <div className="mt-2 max-h-40 overflow-y-auto rounded-xl border border-border/60 bg-background p-3 text-xs leading-relaxed text-foreground">
              <RichStemText
                text={sharedStem}
                media={sharedMedia}
                onSelectMedia={(item) => {
                  setStickyImageUrl(item.url);
                  setIntroExpanded(false);
                }}
              />
            </div>
          )}

          {activeStickyItem && !keyboardOpen && (
            <div className="mt-2">
              <InlineImageBox
                item={activeStickyItem}
                compactHeight
                onHide={() => setStickyImageUrl(null)}
              />
            </div>
          )}
        </div>
      )}

      {/* 2. راس السؤال الكبير (بيانات الورقة مرة واحدة + المقدمة + الصور) */}
      <div ref={headerRef} className="mb-3 px-1.5 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
              {qLabel}
            </h2>
            {first.paper && (
              <span className="rounded-full bg-card px-2.5 py-0.5 text-xs font-medium text-foreground border border-border/60">
                {paperShort(first.paper)}
              </span>
            )}
            {sourceLabel && (
              <span className="rounded-full bg-card px-2.5 py-0.5 text-xs font-medium text-muted-foreground border border-border/60">
                {sourceLabel}
              </span>
            )}
            <span className="rounded-full bg-card px-2.5 py-0.5 text-xs font-medium text-muted-foreground border border-border/60">
              {questions.length} parts · {totalMarks} {totalMarks === 1 ? "mark" : "marks"}
            </span>
          </div>
        </div>

        {sharedStem && (
          <RichStemText
            text={sharedStem}
            media={sharedMedia}
            onSelectMedia={(item) =>
              sharedMedia.length >= 2 && toggleHeaderUrl(item.url)
            }
            className="mt-2.5 text-sm leading-relaxed text-foreground sm:text-base"
          />
        )}

        {sharedMedia.length > 0 && (
          <InlineMediaViewer
            media={sharedMedia}
            openUrls={openHeaderUrls}
            onToggleMedia={(item) => toggleHeaderUrl(item.url)}
            className="mt-3"
          />
        )}
      </div>

      {/* 3. الكروت المتتالية للجزئيات (Stacked Cards) */}
      <div className="space-y-4">
        {questions.map((q, offset) =>
          renderPart(q, startIndex + offset, {
            inGroup: true,
            sharedMedia,
            sharedUrlSet,
            onOpenGroupMedia: handleOpenGroupMedia,
          })
        )}
      </div>
    </div>
  );
}
