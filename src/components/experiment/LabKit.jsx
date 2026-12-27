// src/components/experiment/LabKit.jsx
//
// The bench: the constants bar, the iodine tube, and the two instruments the student reads
// himself. All CSS and inline SVG, no images and no video, so the page stays light on a phone.
import { useEffect, useState } from "react";

import { cx } from "../../lib/utils";
import { CONSTANTS, NO_CHANGE_SECONDS } from "../../lib/experiments";

// Everything on this bench is a simulation, and the page says so next to every number.
export function SimulatedChip({ className }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full border border-amber-300/70 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800",
        className
      )}
    >
      Simulated
    </span>
  );
}

// The title and the constants are one block at the top of the page, and the block sits in the flow:
// it is not pinned over the bench. It was sticky, and the bar then covered the first card on every
// lab. `main` is a scroll container of its own (it carries `overflow-x-hidden` so a phone cannot pan
// sideways), so the sticky inset was measured from the top of `main` instead of the top of the
// window: `top: var(--header-h)` added the whole header again and pushed the bar about 65 px down
// over the content below it. At 390 the "Skip to the bench" button was entirely under the bar and
// could not be tapped, and at 1280 the first line of the Osmosis question was cut off. A pinned bar
// over a bench cannot be made safe by guessing its height, so the bar keeps its own space and every
// block under it keeps its own.
//
// One row on both labs. The enzyme bench has four constants and the photosynthesis bench has five,
// and a wrapping row made the photosynthesis bar two lines tall, which ate the top of every screen
// and pushed the title out of the picture. Five fit at 390; if a bench ever holds more than fits, the
// row scrolls sideways rather than growing a second line over the bench.
export function LabHeader({ title, constants = CONSTANTS }) {
  return (
    <div className="-mx-4 mb-3 border-b border-border/60 bg-background px-4 pb-1.5 pt-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Virtual lab · Paper 6 skill
          </p>
          <h1 className="truncate text-lg font-semibold leading-tight tracking-tight">{title}</h1>
        </div>
        <SimulatedChip className="shrink-0" />
      </div>
      <div className="mt-1.5 flex items-center gap-0.5 overflow-x-auto">
        <span className="shrink-0 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
          Constant
        </span>
        {constants.map((c) => (
          <span
            key={c.id}
            className="shrink-0 whitespace-nowrap rounded-full border border-border bg-muted px-1 py-0.5 text-[10px] font-medium text-foreground"
          >
            {[c.label, c.value].filter(Boolean).join(" ")}
          </span>
        ))}
      </div>
    </div>
  );
}

// The tube of starch and iodine. It clears as the enzyme breaks the starch down; at 60 °C it
// never clears, because the enzyme is denatured.
export function IodineTube({ runKey = "", cleared = false, ms = 3200 }) {
  // The tube has to start blue again for every trial, then clear over the length of that trial.
  // Two frames between the reset and the clear is what lets the browser animate the change.
  const [showClear, setShowClear] = useState(false);
  useEffect(() => {
    if (!cleared) {
      setShowClear(false);
      return undefined;
    }
    setShowClear(false);
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setShowClear(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [runKey, cleared]);
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative h-40 w-11 overflow-hidden rounded-b-[22px] rounded-t-md border-2 border-border bg-white">
        <div
          className="absolute inset-x-0 bottom-0"
          style={{
            height: "74%",
            backgroundColor: showClear ? "#eaf1ff" : "#1e3a8a",
            transitionProperty: "background-color",
            transitionTimingFunction: "linear",
            transitionDuration: `${showClear ? ms : 0}ms`,
          }}
        />
        {/* The surface of the liquid, and a glass highlight that fades out. A solid white bar down
            the whole tube read as a rendering fault rather than as glass. */}
        <div className="absolute inset-x-0 top-[26%] h-px bg-black/15" />
        <div className="absolute left-1.5 top-3 h-[46%] w-1.5 rounded-full bg-gradient-to-b from-white/55 to-white/5" />
      </div>
      <p className="text-[11px] font-medium text-muted-foreground">tube: starch + iodine</p>
    </div>
  );
}

// A thermometer the student reads himself. The scale is 0-100 °C with a line every 10 °C and a
// number every 20 °C.
export function Thermometer({ valueC = 40, height = 204 }) {
  // The glass runs from the top of the stem into the bulb, and the red column stays inside it: the
  // first version drew the column past the end of the glass, so a red bar hung below the tube, and
  // the bulb sat on top of the zero label.
  const top = 14;
  const bulbR = 10;
  const glassBottom = height - 24;
  // The glass bulb is the semicircle the stem ends in, so the red bulb is drawn on that same centre
  // and never pokes out below the glass.
  const bulbCy = glassBottom;
  const bottom = glassBottom - 10;
  const yOf = (v) => bottom - (v / 100) * (bottom - top);
  const ticks = [];
  for (let v = 0; v <= 100; v += 10) {
    const major = v % 20 === 0;
    ticks.push({ v, y: yOf(v), major });
  }
  return (
    <svg
      viewBox={`0 0 104 ${height}`}
      width="104"
      height={height}
      role="img"
      aria-label={`Thermometer showing the water bath at ${valueC} degrees Celsius`}
      className="shrink-0"
    >
      <path
        d={`M30 17 a9 9 0 0 1 18 0 v${glassBottom - 17} a${bulbR} ${bulbR} 0 0 1 -18 0 z`}
        fill="#ffffff"
        stroke="#cbd5e1"
        strokeWidth="1.5"
      />
      <rect x="35" y={yOf(valueC)} width="8" height={glassBottom - yOf(valueC)} rx="4" fill="#dc2626" />
      <circle cx="39" cy={bulbCy} r={bulbR - 2} fill="#dc2626" />
      {ticks.map((t) => (
        <g key={t.v}>
          <line x1="48" x2={t.major ? 58 : 53} y1={t.y} y2={t.y} stroke="#94a3b8" strokeWidth={t.major ? 1.6 : 1} />
          {t.major && (
            <text x="62" y={t.y + 3.5} fontSize="9" fill="#64748b">
              {t.v}
            </text>
          )}
        </g>
      ))}
      <text x="39" y={height - 2} fontSize="8" fill="#64748b" textAnchor="middle">
        °C
      </text>
    </svg>
  );
}

// The stopwatch the student stopped himself. It shows minutes and seconds the way a real one does,
// so reading it is a small conversion and not a guess: 01:19 is 79 seconds.
export function Stopwatch({ seconds = 43, size = 220 }) {
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return (
    <svg
      viewBox="0 0 220 150"
      width={size}
      height={(size * 150) / 220}
      role="img"
      aria-label="Stopwatch display showing minutes and seconds"
      className="mx-auto block"
    >
      <rect x="88" y="2" width="44" height="12" rx="4" fill="#94a3b8" />
      <rect x="20" y="10" width="14" height="9" rx="3" fill="#94a3b8" />
      <rect x="186" y="10" width="14" height="9" rx="3" fill="#94a3b8" />
      <rect x="6" y="18" width="208" height="118" rx="18" fill="#0f172a" stroke="#94a3b8" strokeWidth="2.5" />
      <rect x="16" y="28" width="188" height="66" rx="8" fill="#111c33" />
      <text
        x="110"
        y="78"
        fontSize="46"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
        fill="#e2e8f0"
        textAnchor="middle"
        letterSpacing="3"
      >
        {mm}:{ss}
      </text>
      <text x="110" y="122" fontSize="11" fill="#94a3b8" textAnchor="middle">
        minutes : seconds
      </text>
    </svg>
  );
}

// One row of the "keep everything else the same" step. It says out loud whether the variable is
// held or still changing, because a row of unselected radio buttons read as "these change too" the
// first time a student met it.
export function ConstantRow({ label, note, held, onChange }) {
  return (
    <button
      type="button"
      onClick={onChange}
      aria-pressed={held}
      className={cx(
        "flex w-full items-center gap-3 rounded-xl border p-3 text-left transition",
        held ? "border-emerald-500/60 bg-emerald-50" : "border-amber-400/70 bg-amber-50"
      )}
    >
      <span
        className={cx(
          "grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold",
          held ? "bg-emerald-500 text-white" : "bg-amber-500 text-white"
        )}
      >
        {held ? "✓" : "↕"}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium leading-tight">{label}</span>
        {note && <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{note}</span>}
      </span>
      <span
        className={cx(
          "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
          held ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"
        )}
      >
        {held ? "Held" : "Changing"}
      </span>
    </button>
  );
}

// One option card. Used for all three design questions.
export function VariableCard({ label, note, selected, onSelect, tone = "single" }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cx(
        "flex w-full items-start gap-3 rounded-xl border p-3 text-left transition",
        selected
          ? "border-primary bg-accent text-accent-foreground"
          : "border-border bg-card hover:border-primary/50"
      )}
    >
      <span
        className={cx(
          "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border-2",
          selected ? "border-primary" : "border-border"
        )}
      >
        {selected && <span className="size-2 rounded-full bg-primary" />}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium leading-tight">{label}</span>
        {note && <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{note}</span>}
      </span>
    </button>
  );
}
