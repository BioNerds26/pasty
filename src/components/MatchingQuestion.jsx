import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, CircleCheck, CircleX, Link2, Unlink, X } from "lucide-react";
import {
  gradeMatching,
  hasAnyLink,
  normalizeMatchingOptions,
  normalizePairs,
} from "../lib/matching";
import { cx } from "../lib/utils";

const PAIR_PALETTE = [
  {
    border: "border-indigo-500/70 bg-indigo-500/[0.06]",
    badge: "bg-indigo-600 text-white",
    stroke: "#6366f1",
  },
  {
    border: "border-sky-500/70 bg-sky-500/[0.06]",
    badge: "bg-sky-600 text-white",
    stroke: "#0284c7",
  },
  {
    border: "border-amber-500/70 bg-amber-500/[0.06]",
    badge: "bg-amber-600 text-white",
    stroke: "#d97706",
  },
  {
    border: "border-purple-500/70 bg-purple-500/[0.06]",
    badge: "bg-purple-600 text-white",
    stroke: "#9333ea",
  },
  {
    border: "border-teal-500/70 bg-teal-500/[0.06]",
    badge: "bg-teal-600 text-white",
    stroke: "#0d9488",
  },
  {
    border: "border-rose-500/70 bg-rose-500/[0.06]",
    badge: "bg-rose-600 text-white",
    stroke: "#e11d48",
  },
];

export default function MatchingQuestion({
  question,
  pairs: rawPairs = [],
  onChangePairs,
  submitted = false,
  exam = false,
  onSubmit,
  saving = false,
}) {
  const {
    leftHeader,
    rightHeader,
    leftGroup,
    rightGroup,
    left,
    right,
    oneLinePerLeft,
    oneLinePerRight,
    maxLinks,
    correctPairs,
  } = useMemo(() => normalizeMatchingOptions(question?.options), [question?.options]);

  const pairs = useMemo(
    () => normalizePairs(rawPairs, left.length, right.length),
    [rawPairs, left.length, right.length]
  );

  const [activeSide, setActiveSide] = useState(null); // { side: "left" | "right", index: number }
  const containerRef = useRef(null);
  const leftDotRefs = useRef([]);
  const rightDotRefs = useRef([]);
  const [lines, setLines] = useState([]);

  const locked = submitted;

  const result = useMemo(
    () => (submitted ? gradeMatching(question, pairs) : null),
    [submitted, question, pairs]
  );

  const targetSet = useMemo(
    () => new Set(correctPairs.map(([l, r]) => `${l}:${r}`)),
    [correctPairs]
  );

  // Boxes that no correct link uses are distractors. Saying how many there are
  // helps a student not to muddle the two sides, without revealing which.
  const unusedRightCount = useMemo(() => {
    const used = new Set(correctPairs.map(([, r]) => r));
    return Math.max(0, right.length - used.size);
  }, [correctPairs, right.length]);

  // Pair number map: "l:r" -> 1-based index
  const pairIndexMap = useMemo(() => {
    const map = new Map();
    pairs.forEach(([l, r], idx) => map.set(`${l}:${r}`, idx));
    return map;
  }, [pairs]);

  const connect = useCallback(
    (lIdx, rIdx) => {
      if (locked) return;
      const exists = pairs.some(([l, r]) => l === lIdx && r === rIdx);
      let next = pairs.filter(([l, r]) => {
        if (l === lIdx && r === rIdx) return false;
        if (oneLinePerLeft && l === lIdx) return false;
        if (oneLinePerRight && r === rIdx) return false;
        return true;
      });
      if (!exists) {
        next = [...next, [lIdx, rIdx]];
      }
      onChangePairs?.(normalizePairs(next, left.length, right.length));
      setActiveSide(null);
    },
    [locked, pairs, oneLinePerLeft, oneLinePerRight, onChangePairs, left.length, right.length]
  );

  function handleLeftClick(lIdx) {
    if (locked) return;
    if (activeSide?.side === "left" && activeSide.index === lIdx) {
      setActiveSide(null);
      return;
    }
    if (activeSide?.side === "right") {
      connect(lIdx, activeSide.index);
      return;
    }
    setActiveSide({ side: "left", index: lIdx });
  }

  function handleRightClick(rIdx) {
    if (locked) return;
    if (activeSide?.side === "right" && activeSide.index === rIdx) {
      setActiveSide(null);
      return;
    }
    if (activeSide?.side === "left") {
      connect(activeSide.index, rIdx);
      return;
    }
    setActiveSide({ side: "right", index: rIdx });
  }

  function removePairsForLeft(e, lIdx) {
    e.stopPropagation();
    if (locked) return;
    onChangePairs?.(pairs.filter(([l]) => l !== lIdx));
    if (activeSide?.side === "left" && activeSide.index === lIdx) setActiveSide(null);
  }

  function removePairsForRight(e, rIdx) {
    e.stopPropagation();
    if (locked) return;
    onChangePairs?.(pairs.filter(([, r]) => r !== rIdx));
    if (activeSide?.side === "right" && activeSide.index === rIdx) setActiveSide(null);
  }

  const recomputeLines = useCallback(() => {
    const root = containerRef.current;
    if (!root) return;
    const rootRect = root.getBoundingClientRect();
    const nextLines = [];

    pairs.forEach(([lIdx, rIdx], idx) => {
      const lEl = leftDotRefs.current[lIdx];
      const rEl = rightDotRefs.current[rIdx];
      if (!lEl || !rEl) return;
      const lr = lEl.getBoundingClientRect();
      const rr = rEl.getBoundingClientRect();
      const x1 = lr.left + lr.width / 2 - rootRect.left;
      const y1 = lr.top + lr.height / 2 - rootRect.top;
      const x2 = rr.left + rr.width / 2 - rootRect.left;
      const y2 = rr.top + rr.height / 2 - rootRect.top;

      const isTarget = targetSet.has(`${lIdx}:${rIdx}`);
      const palette = PAIR_PALETTE[idx % PAIR_PALETTE.length];
      const stroke = submitted
        ? isTarget
          ? "#10b981"
          : "#ef4444"
        : palette.stroke;

      nextLines.push({ key: `${lIdx}:${rIdx}`, x1, y1, x2, y2, stroke });
    });

    setLines(nextLines);
  }, [pairs, targetSet, submitted]);

  useLayoutEffect(() => {
    recomputeLines();
  }, [recomputeLines]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const ro = new ResizeObserver(() => recomputeLines());
    ro.observe(root);
    window.addEventListener("resize", recomputeLines);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", recomputeLines);
    };
  }, [recomputeLines]);

  const showCorrectSummary =
    submitted && result && !result.isCorrect && correctPairs.length > 0;

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Link2 className="size-3.5" />
          {locked
            ? "Submitted pairs"
            : activeSide
              ? `Selected — now tap a matching box on the ${activeSide.side === "left" ? "right" : "left"}`
              : "Tap a box on the left, then tap its match on the right"}
        </span>
        {!submitted && (
          <span className="flex items-center gap-3">
            {unusedRightCount > 0 && (
              <span className="text-muted-foreground/80">
                {unusedRightCount} box{unusedRightCount === 1 ? "" : "es"} not used
              </span>
            )}
            <span>
              Linked: <strong className="text-foreground">{pairs.length}</strong>
              {maxLinks ? ` / ${maxLinks}` : ""}
            </span>
          </span>
        )}
      </div>

      <div ref={containerRef} className="relative">
        {/* Desktop SVG Connector Lines */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden h-full w-full sm:block"
        >
          {lines.map((ln) => {
            const dx = Math.max(36, Math.abs(ln.x2 - ln.x1) * 0.45);
            const d = `M ${ln.x1} ${ln.y1} C ${ln.x1 + dx} ${ln.y1}, ${ln.x2 - dx} ${ln.y2}, ${ln.x2} ${ln.y2}`;
            return (
              <path
                key={ln.key}
                d={d}
                fill="none"
                stroke={ln.stroke}
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            );
          })}
        </svg>

        <div className="grid gap-4 sm:grid-cols-2 sm:gap-14">
          {/* Left Column */}
          <div className="space-y-2.5">
            <div className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {leftHeader}
            </div>
            {left.map((label, lIdx) => {
              const linkedPairs = pairs.filter(([l]) => l === lIdx);
              const isSelected = activeSide?.side === "left" && activeSide.index === lIdx;
              const firstPairIdx =
                linkedPairs.length > 0
                  ? pairIndexMap.get(`${linkedPairs[0][0]}:${linkedPairs[0][1]}`)
                  : null;
              const palette =
                firstPairIdx !== null ? PAIR_PALETTE[firstPairIdx % PAIR_PALETTE.length] : null;

              let cardTone = "border-border/70 bg-card hover:border-foreground/35";
              if (isSelected) {
                cardTone = "border-primary bg-primary/10 ring-2 ring-primary/30";
              } else if (submitted && linkedPairs.length > 0) {
                const allOk = linkedPairs.every(([l, r]) => targetSet.has(`${l}:${r}`));
                cardTone = allOk
                  ? "border-emerald-500 bg-emerald-500/10"
                  : "border-red-500 bg-red-500/10";
              } else if (palette) {
                cardTone = palette.border;
              }

              const showLeftGroup =
                leftGroup[lIdx] && leftGroup[lIdx] !== (lIdx > 0 ? leftGroup[lIdx - 1] : "");

              return (
                <Fragment key={lIdx}>
                {showLeftGroup ? (
                  <div className="flex items-center gap-2 px-1 pt-2">
                    <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {leftGroup[lIdx]}
                    </span>
                    <span className="h-px flex-1 bg-border/60" />
                  </div>
                ) : null}
                <div
                  role="button"
                  tabIndex={locked ? -1 : 0}
                  onClick={() => handleLeftClick(lIdx)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleLeftClick(lIdx);
                    }
                  }}
                  className={cx(
                    "relative flex min-h-13 items-center justify-between gap-2.5 rounded-xl border p-3.5 text-sm transition select-none",
                    locked ? "cursor-default" : "cursor-pointer",
                    cardTone
                  )}
                >
                  <span className="leading-snug font-medium text-foreground">{label}</span>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {linkedPairs.map(([l, r]) => {
                      const pIdx = pairIndexMap.get(`${l}:${r}`) ?? 0;
                      const isOk = targetSet.has(`${l}:${r}`);
                      const pStyle = PAIR_PALETTE[pIdx % PAIR_PALETTE.length];
                      return (
                        <span
                          key={`${l}:${r}`}
                          className={cx(
                            "inline-flex size-6 items-center justify-center rounded-full text-xs font-bold",
                            submitted
                              ? isOk
                                ? "bg-emerald-500 text-white"
                                : "bg-red-500 text-white"
                              : pStyle.badge
                          )}
                        >
                          {submitted ? (isOk ? <Check className="size-3.5" /> : <X className="size-3.5" />) : pIdx + 1}
                        </span>
                      );
                    })}

                    {!locked && linkedPairs.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => removePairsForLeft(e, lIdx)}
                        title="Unlink"
                        aria-label={`Unlink ${label}`}
                        className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <Unlink className="size-3.5" />
                      </button>
                    )}

                    {/* Anchor dot for desktop SVG line */}
                    <span
                      ref={(el) => {
                        leftDotRefs.current[lIdx] = el;
                      }}
                      className="hidden size-2.5 rounded-full bg-border sm:inline-block"
                    />
                  </div>
                </div>
                </Fragment>
              );
            })}
          </div>

          {/* Right Column */}
          <div className="space-y-2.5">
            <div className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {rightHeader}
            </div>
            {right.map((label, rIdx) => {
              const linkedPairs = pairs.filter(([, r]) => r === rIdx);
              const isSelected = activeSide?.side === "right" && activeSide.index === rIdx;
              const firstPairIdx =
                linkedPairs.length > 0
                  ? pairIndexMap.get(`${linkedPairs[0][0]}:${linkedPairs[0][1]}`)
                  : null;
              const palette =
                firstPairIdx !== null ? PAIR_PALETTE[firstPairIdx % PAIR_PALETTE.length] : null;

              let cardTone = "border-border/70 bg-card hover:border-foreground/35";
              if (isSelected) {
                cardTone = "border-primary bg-primary/10 ring-2 ring-primary/30";
              } else if (submitted && linkedPairs.length > 0) {
                const allOk = linkedPairs.every(([l, r]) => targetSet.has(`${l}:${r}`));
                cardTone = allOk
                  ? "border-emerald-500 bg-emerald-500/10"
                  : "border-red-500 bg-red-500/10";
              } else if (palette) {
                cardTone = palette.border;
              }

              const showRightGroup =
                rightGroup[rIdx] && rightGroup[rIdx] !== (rIdx > 0 ? rightGroup[rIdx - 1] : "");

              return (
                <Fragment key={rIdx}>
                {showRightGroup ? (
                  <div className="flex items-center gap-2 px-1 pt-2">
                    <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {rightGroup[rIdx]}
                    </span>
                    <span className="h-px flex-1 bg-border/60" />
                  </div>
                ) : null}
                <div
                  role="button"
                  tabIndex={locked ? -1 : 0}
                  onClick={() => handleRightClick(rIdx)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleRightClick(rIdx);
                    }
                  }}
                  className={cx(
                    "relative flex min-h-13 items-center justify-between gap-2.5 rounded-xl border p-3.5 text-sm transition select-none",
                    locked ? "cursor-default" : "cursor-pointer",
                    cardTone
                  )}
                >
                  <div className="flex shrink-0 items-center gap-1.5">
                    {/* Anchor dot for desktop SVG line */}
                    <span
                      ref={(el) => {
                        rightDotRefs.current[rIdx] = el;
                      }}
                      className="hidden size-2.5 rounded-full bg-border sm:inline-block"
                    />

                    {linkedPairs.map(([l, r]) => {
                      const pIdx = pairIndexMap.get(`${l}:${r}`) ?? 0;
                      const isOk = targetSet.has(`${l}:${r}`);
                      const pStyle = PAIR_PALETTE[pIdx % PAIR_PALETTE.length];
                      return (
                        <span
                          key={`${l}:${r}`}
                          className={cx(
                            "inline-flex size-6 items-center justify-center rounded-full text-xs font-bold",
                            submitted
                              ? isOk
                                ? "bg-emerald-500 text-white"
                                : "bg-red-500 text-white"
                              : pStyle.badge
                          )}
                        >
                          {submitted ? (isOk ? <Check className="size-3.5" /> : <X className="size-3.5" />) : pIdx + 1}
                        </span>
                      );
                    })}
                  </div>

                  <span className="flex-1 leading-snug text-foreground">{label}</span>

                  {!locked && linkedPairs.length > 0 && (
                    <button
                      type="button"
                      onClick={(e) => removePairsForRight(e, rIdx)}
                      title="Unlink"
                      aria-label={`Unlink ${label}`}
                      className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <Unlink className="size-3.5" />
                    </button>
                  )}
                </div>
                </Fragment>
              );
            })}
          </div>
        </div>
      </div>

      {/* Correct matches panel when user made an error or missed a link */}
      {showCorrectSummary && (
        <div className="space-y-2 rounded-xl border border-emerald-500/40 bg-emerald-500/[0.06] p-3.5 text-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            Correct matches
          </div>
          <ul className="space-y-1.5">
            {correctPairs.map(([lIdx, rIdx], i) => (
              <li key={i} className="flex flex-wrap items-center gap-2 text-foreground">
                <span className="font-semibold">{left[lIdx]}</span>
                <ArrowRight className="size-3.5 shrink-0 text-emerald-600" />
                <span>{right[rIdx]}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!exam && !submitted && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!hasAnyLink(pairs) || saving}
            onClick={() => onSubmit?.(pairs)}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Check Answer
          </button>
        </div>
      )}

      {!exam && submitted && result && (
        <div
          role="status"
          className={cx(
            "flex flex-wrap items-center justify-between gap-2 rounded-xl border p-4 text-sm",
            result.isCorrect
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : result.score > 0
                ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                : "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300"
          )}
        >
          <span className="flex items-center gap-2 font-medium">
            {result.isCorrect ? (
              <>
                <CircleCheck className="size-4 shrink-0" />
                Correct! All pairs matched accurately.
              </>
            ) : result.falsePositives > 0 ? (
              <>
                <CircleX className="size-4 shrink-0" />
                {result.falsePositives} wrong link{result.falsePositives > 1 ? "s" : ""} deducted{" "}
                {result.falsePositives > 1 ? "marks" : "a mark"}.
              </>
            ) : (
              <>
                <CircleX className="size-4 shrink-0" />
                Not quite — check the correct matches above.
              </>
            )}
          </span>
          <span className="font-semibold">
            Score: {result.score} / {result.maxMarks}{" "}
            {result.maxMarks === 1 ? "mark" : "marks"}
          </span>
        </div>
      )}
    </div>
  );
}