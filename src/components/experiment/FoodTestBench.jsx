// src/components/experiment/FoodTestBench.jsx
//
// The bench for the food tests: one test tube holding the sample and the reagent, a water bath when
// the test needs heating, and nothing else. The tube's contents change colour when the reading is
// taken, so the colour the student taps is the colour he can see.
//
// Nothing here decides anything: the page owns the reading, this draws it.
import { cx } from "../../lib/utils";

// The colours the four tests give, as they look in a tube. The names are the mark scheme's words.
export const COLOUR_HEX = {
  "blue-black": "#1e293b",
  "yellow-brown": "#b45309",
  orange: "#f97316",
  colourless: "#f8fafc",
  blue: "#2563eb",
  green: "#16a34a",
  "brick-red": "#b91c1c",
  pink: "#f472b6",
  purple: "#7c3aed",
  clear: "#f8fafc",
  "milky white": "#e2e8f0",
  yellow: "#fde047",
};

export function colourHex(name) {
  return COLOUR_HEX[name] ?? "#e2e8f0";
}

export default function FoodTestBench({ test, sample, colour = null, running = false, heating = false }) {
  // Before the reading is taken, the tube holds the reagent at its own colour: blue Benedict's on a
  // sample with no reducing sugar stays blue, and that is the point of showing it.
  const shown = colour ?? (running ? test?.before : null);
  const fill = shown ? colourHex(shown) : "#f1f5f9";
  return (
    <svg viewBox="0 0 300 200" className="w-full" role="img" aria-label={`${test?.name ?? "Test"} on sample ${sample ?? ""}`}>
      {/* the water bath, only when the test needs one */}
      {test?.needsHeat && (
        <g>
          <rect x="150" y="96" width="120" height="70" rx="10" className={cx("stroke-slate-400", heating ? "fill-rose-100" : "fill-sky-100/60")} strokeWidth="2.5" />
          <text x="210" y="182" textAnchor="middle" className="fill-muted-foreground text-[9px]">
            water bath 60-80 °C
          </text>
          {heating &&
            [0, 1, 2].map((i) => (
              <path
                key={i}
                d={`M${170 + i * 30} 108 q6 -8 0 -16 q-6 -8 0 -16`}
                fill="none"
                stroke="#fb7185"
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.7"
              />
            ))}
        </g>
      )}

      {/* the tube */}
      <path d="M96 34 v108 a20 20 0 0 0 40 0 v-108" fill="#ffffff" stroke="currentColor" className="text-slate-400" strokeWidth="3" />
      <path d={`M99 ${86} v56 a17 17 0 0 0 34 0 v-56 z`} fill={fill} style={{ transition: "fill 700ms ease" }} />
      <rect x="92" y="26" width="48" height="8" rx="4" className="fill-slate-400" />
      <text x="116" y="190" textAnchor="middle" className="fill-muted-foreground text-[9px]">
        sample {sample}
      </text>
      {running && (
        <text x="116" y="16" textAnchor="middle" className="fill-muted-foreground text-[9px]">
          {test?.needsHeat && heating ? "heating…" : "working…"}
        </text>
      )}
      {shown && (
        <text x="116" y="176" textAnchor="middle" className="fill-slate-600 text-[10px] font-medium">
          {shown}
        </text>
      )}
    </svg>
  );
}
