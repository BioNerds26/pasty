// src/components/experiment/PhotoBench.jsx
//
// The bench for the photosynthesis lab: the beaker of water with the plant in it, the lamp on its
// stand at the distance the student set, the rule he reads that distance from, and the bubble
// counter he reads the count from. All CSS and inline SVG, no images and no video, so the page
// stays light on a phone.
//
// Nothing here knows about enzymes, and nothing here is shared with the enzyme bench: this file is
// additive, so the first lab renders exactly as it did.
import { COUNT_SECONDS, DISTANCES } from "../../lib/photosynthesis";

const RULE_LEFT = 46;
const RULE_RIGHT = 318;
const RULE_Y = 134;
const PLANT_X = 60;
const LAMP_NEAR_X = 140;

// Where the lamp stands on screen for a distance in cm. The rule and the lamp share this scale, so
// a student can check the picture against the number he read.
const lampXOf = (distanceCm) => {
  const first = DISTANCES[0];
  const last = DISTANCES[DISTANCES.length - 1];
  const share = (distanceCm - first) / (last - first);
  return LAMP_NEAR_X + share * (RULE_RIGHT - 24 - LAMP_NEAR_X);
};

export function PhotoBench({ distanceCm = 120, running = false, cleared = false }) {
  const lampX = lampXOf(distanceCm);
  return (
    <svg
      viewBox="0 34 330 126"
      className="w-full"
      role="img"
      aria-label={`A plant in water with a lamp ${distanceCm} cm away`}
    >
      {/* the bench */}
      <line x1="18" y1="124" x2="322" y2="124" stroke="#cbd5e1" strokeWidth="2" />

      {/* The beaker: glass, then the water only up to its own surface. The first version filled the
          whole beaker the same pale blue and drew a line near the top, which read as a lid rather
          than as water. */}
      <rect x={PLANT_X - 30} y="52" width="60" height="72" rx="6" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.5" />
      <path
        d={`M${PLANT_X - 30} 62 h60 v56 a6 6 0 0 1 -6 6 h-48 a6 6 0 0 1 -6 -6 z`}
        fill="#dbeafe"
        opacity="0.85"
      />
      <line x1={PLANT_X - 30} y1="62" x2={PLANT_X + 30} y2="62" stroke="#93c5fd" strokeWidth="2" />
      {[0, 1, 2, 3].map((i) => (
        <line
          key={`leaf-${i}`}
          x1={PLANT_X}
          y1={114 - i * 14}
          x2={PLANT_X + (i % 2 === 0 ? 14 : -14)}
          y2={104 - i * 14}
          stroke="#15803d"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      ))}
      <line x1={PLANT_X} y1="120" x2={PLANT_X} y2="68" stroke="#166534" strokeWidth="2.4" strokeLinecap="round" />

      {/* the bubbles leaving the plant, only while the trial runs */}
      {running &&
        [0, 1, 2].map((i) => (
          <circle key={`b-${i}`} cx={PLANT_X + 4 + i * 3} cy="96" r={1.6 + i * 0.4} fill="#2563eb" opacity="0.75">
            <animate
              attributeName="cy"
              from="96"
              to="66"
              dur={`${1.1 + i * 0.35}s`}
              begin={`${i * 0.3}s`}
              repeatCount="indefinite"
            />
            <animate
              attributeName="opacity"
              values="0.8;0.9;0"
              dur={`${1.1 + i * 0.35}s`}
              begin={`${i * 0.3}s`}
              repeatCount="indefinite"
            />
          </circle>
        ))}

      {/* the lamp on its stand */}
      <line x1={lampX} y1="124" x2={lampX} y2="82" stroke="#64748b" strokeWidth="2.4" />
      <rect
        x={lampX - 13}
        y="62"
        width="26"
        height="20"
        rx="5"
        fill={cleared ? "#fef3c7" : "#fde68a"}
        stroke="#b45309"
        strokeWidth="1.5"
      />
      <circle cx={lampX - 4} cy="72" r="6" fill="#f59e0b" />
      {[0, 1, 2].map((i) => (
        <line
          key={`ray-${i}`}
          x1={lampX - 14}
          y1={66 + i * 5}
          x2={lampX - 26}
          y2={62 + i * 7}
          stroke="#fbbf24"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      ))}

      {/* the distance between the lamp and the plant */}
      <line
        x1={PLANT_X + 30}
        y1="100"
        x2={lampX - 14}
        y2="100"
        stroke="#94a3b8"
        strokeWidth="1.2"
        strokeDasharray="4 3"
      />
      <text x={(PLANT_X + 30 + lampX - 14) / 2} y="95" fontSize="10" fill="#475569" textAnchor="middle">
        {distanceCm} cm
      </text>

      {/* the metre rule the student reads the distance from */}
      <line x1={RULE_LEFT} y1={RULE_Y} x2={RULE_RIGHT} y2={RULE_Y} stroke="#94a3b8" strokeWidth="2" />
      {DISTANCES.map((d) => {
        const x = lampXOf(d);
        return (
          <g key={`tick-${d}`}>
            <line x1={x} y1={RULE_Y} x2={x} y2={RULE_Y + 5} stroke="#94a3b8" strokeWidth="1.2" />
            <text x={x} y={RULE_Y + 15} fontSize="7.5" fill="#94a3b8" textAnchor="middle">
              {d}
            </text>
          </g>
        );
      })}
      <text x={RULE_LEFT - 4} y={RULE_Y + 15} fontSize="7.5" fill="#94a3b8" textAnchor="end">
        cm
      </text>
    </svg>
  );
}

// The bubble counter the student stopped himself. It shows one number: the bubbles counted in the
// three minutes the trial ran, which is the reading he types in.
export function BubbleCounter({ bubbles = 0, size = 220 }) {
  return (
    <svg
      viewBox="0 0 220 132"
      width={size}
      height={(size * 132) / 220}
      role="img"
      aria-label="Bubble counter display showing the number of bubbles counted"
      className="mx-auto block"
    >
      <rect x="88" y="2" width="44" height="10" rx="4" fill="#94a3b8" />
      <rect x="6" y="12" width="208" height="112" rx="18" fill="#0f172a" stroke="#94a3b8" strokeWidth="2.5" />
      <rect x="16" y="22" width="188" height="62" rx="8" fill="#111c33" />
      <text
        x="110"
        y="70"
        fontSize="40"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
        fill="#e2e8f0"
        textAnchor="middle"
        letterSpacing="2"
      >
        {bubbles}
      </text>
      <text x="110" y="106" fontSize="11" fill="#94a3b8" textAnchor="middle">
        bubbles in {COUNT_SECONDS / 60} minutes
      </text>
    </svg>
  );
}
