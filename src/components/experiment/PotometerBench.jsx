// src/components/experiment/PotometerBench.jsx
//
// The bench for the transpiration lab: a leafy shoot in a potometer, tubing full of water, an air
// bubble that the fan pushes along, and the ruler the student reads.
//
// The bubble's position on the tubing is the distance on the ruler, so the number in the table is the
// thing he can see. Nothing here decides anything: the page owns the reading, this draws it.

const SCALE_MM = 30;

export default function PotometerBench({ speed = 0, distance = null, running = false }) {
  const shown = Number.isFinite(distance) ? Math.max(0, Math.min(SCALE_MM, distance)) : 0;
  const bubbleX = 78 + (shown / SCALE_MM) * 150;

  return (
    <svg viewBox="0 0 320 200" className="w-full" role="img" aria-label={`Potometer with the fan at ${speed} km per hour`}>
      {/* the fan */}
      <g>
        <circle cx="34" cy="86" r="22" className={running ? "fill-sky-100" : "fill-slate-100"} stroke="currentColor" strokeWidth="2" />
        {[0, 60, 120, 180, 240, 300].map((angle) => (
          <line
            key={angle}
            x1="34"
            y1="86"
            x2={34 + 18 * Math.cos((angle * Math.PI) / 180)}
            y2={86 + 18 * Math.sin((angle * Math.PI) / 180)}
            stroke="currentColor"
            className={running ? "text-sky-500" : "text-slate-400"}
            strokeWidth="2"
            strokeLinecap="round"
          />
        ))}
        <text x="34" y="122" textAnchor="middle" className="fill-muted-foreground text-[9px]">
          fan {speed} km/h
        </text>
        {running && (
          <text x="34" y="60" textAnchor="middle" className="fill-sky-600 text-[9px]">
            on
          </text>
        )}
      </g>

      {/* the shoot */}
      <g>
        <path d="M262 92 v-56" stroke="#4d7c0f" strokeWidth="4" strokeLinecap="round" />
        <path d="M262 58 q-22 -6 -30 -22 q22 2 30 14 z" fill="#65a30d" />
        <path d="M262 46 q20 -8 28 -24 q-20 0 -28 12 z" fill="#4d7c0f" />
        <path d="M262 72 q24 -4 32 -20 q-22 -2 -32 10 z" fill="#84cc16" />

      </g>

      {/* the bung */}
      <rect x="238" y="80" width="14" height="22" rx="3" className="fill-amber-700" />
      <text x="245" y="120" textAnchor="middle" className="fill-muted-foreground text-[9px]">
        bung
      </text>

      {/* the tubing, with water behind the bubble */}
      <rect x="70" y="84" width="172" height="14" rx="7" className="fill-sky-100" stroke="currentColor" strokeWidth="1.5" />
      <rect x="70" y="84" width={Math.max(0, bubbleX - 70)} height="14" rx="7" className="fill-sky-300/70" />
      <circle cx={bubbleX} cy="91" r="7" className="fill-white stroke-slate-500" strokeWidth="1.5" />
      <text x={bubbleX} y="76" textAnchor="middle" className="fill-slate-600 text-[9px]">
        air bubble
      </text>

      {/* the ruler */}
      <line x1="78" y1="112" x2="228" y2="112" stroke="currentColor" className="text-slate-500" strokeWidth="1.5" />
      {[0, 5, 10, 15, 20, 25, 30].map((mm) => {
        const x = 78 + (mm / SCALE_MM) * 150;
        return (
          <g key={mm}>
            <line x1={x} y1="112" x2={x} y2={mm % 10 === 0 ? 122 : 118} stroke="currentColor" className="text-slate-500" strokeWidth="1.5" />
            {mm % 10 === 0 && (
              <text x={x} y="132" textAnchor="middle" className="fill-muted-foreground text-[9px] tabular-nums">
                {mm}
              </text>
            )}
          </g>
        );
      })}
      <text x="153" y="148" textAnchor="middle" className="fill-muted-foreground text-[9px]">
        distance moved / mm
      </text>

      {Number.isFinite(distance) && (
        <text x="153" y="168" textAnchor="middle" className="fill-slate-700 text-[10px] font-medium tabular-nums">
          {shown.toFixed(1)} mm in five minutes
        </text>
      )}
      {running && !Number.isFinite(distance) && (
        <text x="153" y="168" textAnchor="middle" className="fill-muted-foreground text-[10px]">
          timing…
        </text>
      )}
    </svg>
  );
}
