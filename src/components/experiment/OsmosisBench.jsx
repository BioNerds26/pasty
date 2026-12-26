// src/components/experiment/OsmosisBench.jsx
//
// The bench for the osmosis lab: a beaker of sucrose solution with one potato cylinder in it, and a
// balance beside it. The cylinder swells or shrinks while it soaks, so the thing the number says is
// also the thing the student can see, which is the whole point of a bench rather than a table.
//
// Nothing here decides anything: the page owns the readings, this draws them.
import { cx } from "../../lib/utils";
import { massDisplay } from "../../lib/osmosis";

const W = 300;
const H = 210;

export default function OsmosisBench({ concentration = 0, mass = null, running = false, soaked = false, delta = 0 }) {
  // The cylinder's drawn width follows the mass change: a cylinder that lost 15% of its mass is
  // visibly thinner, and one that gained is visibly fatter. Capped, so a big change still fits.
  const grow = Math.max(-1, Math.min(1, (delta ?? 0) / 0.5));
  const width = 26 + grow * 8;
  const liquidTop = 78;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Beaker of ${concentration} mol per dm3 sucrose with a potato cylinder`}>
      {/* the bench line */}
      <line x1="12" y1={H - 18} x2={W - 12} y2={H - 18} stroke="currentColor" className="text-border" strokeWidth="2" />

      {/* beaker */}
      <path
        d={`M40 44 L40 ${H - 40} Q40 ${H - 26} 54 ${H - 26} L132 ${H - 26} Q146 ${H - 26} 146 ${H - 40} L146 44`}
        fill="none"
        stroke="currentColor"
        className="text-slate-400"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* solution */}
      <rect x="42" y={liquidTop} width="102" height={H - 40 - liquidTop + 12} rx="6" className={cx("fill-sky-200/70", concentration >= 0.6 && "fill-amber-200/70")} />
      {/* the cylinder, thinner as it loses mass */}
      <rect
        x={92 - width / 2}
        y={liquidTop + 18}
        width={width}
        height={72}
        rx={width / 2}
        className="fill-amber-100 stroke-amber-700/60"
        strokeWidth="2"
        style={{ transition: "width 900ms ease, x 900ms ease" }}
      />
      {/* the label on the beaker */}
      <text x="93" y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[10px]">
        {concentration.toFixed(2)} mol/dm³ sucrose
      </text>

      {/* balance */}
      <rect x="176" y="96" width="112" height="74" rx="10" className="fill-card stroke-border" strokeWidth="2" />
      <rect x="188" y="106" width="88" height="30" rx="4" className="fill-slate-900" />
      <text x="232" y="127" textAnchor="middle" className="fill-emerald-300 font-mono text-[15px] tabular-nums">
        {massDisplay(mass)}
      </text>
      <text x="232" y="152" textAnchor="middle" className="fill-muted-foreground text-[10px]">
        {running ? "soaking…" : soaked ? "after the hour" : "before"}
      </text>
      <rect x="186" y="170" width="92" height="8" rx="4" className="fill-slate-300" />
    </svg>
  );
}
