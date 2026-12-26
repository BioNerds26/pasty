// src/components/experiment/RespirationBench.jsx
//
// The bench for the respiration lab: two sealed tubes, each with seeds and indicator, and the colour
// the indicator has gone at the time the student is looking at.
//
// Nothing here decides anything: the page owns the reading, this draws it.
import { cx } from "../../lib/utils";

export const INDICATOR_HEX = {
  purple: "#7c3aed",
  red: "#dc2626",
  orange: "#f97316",
  yellow: "#facc15",
};

export function indicatorHex(colour) {
  return INDICATOR_HEX[colour] ?? "#e2e8f0";
}

export default function RespirationBench({ minute = 0, colourA = null, colourB = null, running = false }) {
  return (
    <svg viewBox="0 0 320 204" className="w-full" role="img" aria-label={`Two sealed tubes over seeds at ${minute} minutes`}>
      {[
        { x: 96, id: "A", colour: colourA, seeds: "living seeds" },
        { x: 196, id: "B", colour: colourB, seeds: "boiled seeds" },
      ].map((tube) => (
        <g key={tube.id}>
          {/* the tube */}
          <path d={`M${tube.x} 30 v104 a26 26 0 0 0 52 0 v-104`} fill="#ffffff" stroke="currentColor" className="text-slate-400" strokeWidth="3" />
          {/* the indicator */}
          <path
            d={`M${tube.x + 3} ${96} v38 a23 23 0 0 0 46 0 v-38 z`}
            fill={tube.colour ? indicatorHex(tube.colour) : "#eef2f7"}
            style={{ transition: "fill 700ms ease" }}
          />
          {/* the seeds at the bottom */}
          {[0, 1, 2, 3].map((i) => (
            <ellipse
              key={i}
              cx={tube.x + 13 + (i % 2) * 16}
              cy={130 + Math.floor(i / 2) * 9}
              rx="6"
              ry="4.5"
              className={cx("fill-amber-700/80", running && "animate-pulse")}
            />
          ))}
          {/* the seal */}
          <rect x={tube.x - 4} y="22" width="60" height="8" rx="4" className="fill-slate-400" />
          <text x={tube.x + 26} y="172" textAnchor="middle" className="fill-muted-foreground text-[9px]">
            tube {tube.id}
          </text>
          <text x={tube.x + 26} y="184" textAnchor="middle" className="fill-muted-foreground text-[9px]">
            {tube.seeds}
          </text>
          {tube.colour && (
            <text x={tube.x + 26} y="198" textAnchor="middle" className="fill-slate-700 text-[10px] font-medium">
              {tube.colour}
            </text>
          )}
        </g>
      ))}
      <text x="160" y="12" textAnchor="middle" className="fill-muted-foreground text-[9px]">
        {minute} minutes after sealing
      </text>
    </svg>
  );
}
