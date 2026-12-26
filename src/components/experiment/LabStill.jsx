// src/components/experiment/LabStill.jsx
//
// The still of a bench that runs across the top of a hub card: the bench the student is about to
// use, drawn in the same palette as the bench itself, wide enough to read at 392. Not an
// illustration of the topic: he should recognise the water bath when he gets to it.
//
// The bottom of each drawing fades into the card (the card supplies the gradient), so a title
// printed under it never sits on a busy edge. Decorative: the card's title and promise already say
// which lab it is, so both are hidden from a screen reader.
const SKY = "#e0f2fe";
const LINE = "#0369a1";

export function EnzymeStill({ className }) {
  return (
    <svg viewBox="0 0 320 96" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {/* the water bath, wide and low, the way it sits on the bench */}
      <rect x="34" y="34" width="252" height="52" rx="10" fill={SKY} stroke={LINE} strokeWidth="2.5" />
      <path d="M44 52 h232" stroke="#7dd3fc" strokeWidth="3" strokeLinecap="round" />
      {/* the tube, its iodine gone blue-black */}
      <path d="M126 10 h34 v40 a17 17 0 0 1 -34 0 z" fill="#ffffff" stroke={LINE} strokeWidth="2.5" />
      <path d="M128 34 h30 v16 a15 15 0 0 1 -30 0 z" fill="#1e293b" />
      <rect x="122" y="4" width="42" height="7" rx="3.5" fill={LINE} />
      {/* the thermometer, reading hot */}
      <path d="M210 12 v44" stroke="#cbd5e1" strokeWidth="7" strokeLinecap="round" />
      <path d="M210 34 v22" stroke="#b91c1c" strokeWidth="4" strokeLinecap="round" />
      <circle cx="210" cy="64" r="7" fill="#b91c1c" />
      {/* the stopwatch, waiting */}
      <circle cx="262" cy="30" r="13" fill="#ffffff" stroke={LINE} strokeWidth="2.5" />
      <path d="M262 22 v9 l6 4" stroke={LINE} strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function PhotosynthesisStill({ className }) {
  return (
    <svg viewBox="0 0 320 96" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {/* the lamp on its stand */}
      <circle cx="52" cy="30" r="15" fill="#fde68a" stroke="#b45309" strokeWidth="2.5" />
      <path d="M52 45 v34" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
      <path d="M36 82 h32" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          d={`M74 ${22 + i * 12} h46`}
          stroke="#f59e0b"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="5 5"
        />
      ))}
      {/* the beaker of pondweed, bubbles coming off it */}
      <path d="M196 20 v52 a8 8 0 0 0 8 8 h72 a8 8 0 0 0 8 -8 v-52" fill={SKY} stroke={LINE} strokeWidth="2.5" />
      <path d="M206 62 c8 -16 16 4 24 -12 c8 -16 16 6 24 -6" fill="none" stroke="#15803d" strokeWidth="3" strokeLinecap="round" />
      <circle cx="222" cy="40" r="3" fill={LINE} />
      <circle cx="240" cy="32" r="2.5" fill={LINE} />
      <circle cx="258" cy="42" r="2" fill={LINE} />
      <circle cx="272" cy="34" r="2.5" fill={LINE} />
      {/* the rule the distance is read from */}
      <path d="M92 88 h216" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function OsmosisStill({ className }) {
  return (
    <svg viewBox="0 0 320 96" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {/* the rack of six beakers, the concentration rising to the right */}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const x = 26 + i * 46;
        const fill = i === 0 ? "#bae6fd" : i < 3 ? "#7dd3fc" : "#fcd34d";
        return (
          <g key={i}>
            <path d={`M${x} 40 v34 a6 6 0 0 0 6 6 h24 a6 6 0 0 0 6 -6 v-34`} fill="#ffffff" stroke={LINE} strokeWidth="2.5" />
            <path d={`M${x + 2} ${56 - i * 2} h32 v${18 + i * 2} a4 4 0 0 1 -4 4 h-24 a4 4 0 0 1 -4 -4 z`} fill={fill} />
            {/* the cylinder standing in the solution */}
            <rect x={x + 14} y={50} width="8" height={26 - i} rx="4" fill="#fde68a" stroke="#b45309" strokeWidth="1.5" />
          </g>
        );
      })}
      {/* the balance, reading the change */}
      <rect x="118" y="8" width="84" height="26" rx="6" fill="#ffffff" stroke={LINE} strokeWidth="2.5" />
      <rect x="126" y="13" width="68" height="12" rx="3" fill="#0f172a" />
      <path d="M132 19 h30" stroke="#34d399" strokeWidth="3" strokeLinecap="round" />
      <path d="M112 34 h96" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function FoodTestsStill({ className }) {
  return (
    <svg viewBox="0 0 320 96" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {/* four tubes in a rack, each a different colour: the four tests in one picture */}
      {["#1e293b", "#b91c1c", "#7c3aed", "#e2e8f0"].map((fill, i) => {
        const x = 46 + i * 60;
        return (
          <g key={fill}>
            <path d={`M${x} 22 v46 a10 10 0 0 0 20 0 v-46`} fill="#ffffff" stroke={LINE} strokeWidth="2.5" />
            <path d={`M${x + 2} ${50} v18 a8 8 0 0 0 16 0 v-18 z`} fill={fill} />
            <rect x={x - 2} y="16" width="24" height="5" rx="2.5" fill={LINE} />
          </g>
        );
      })}
      {/* the rack */}
      <path d="M34 76 h252" stroke={LINE} strokeWidth="3" strokeLinecap="round" />
      {/* the dropper over the first tube */}
      <path d="M52 4 v14" stroke={LINE} strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="52" cy="22" r="3" fill={LINE} />
    </svg>
  );
}

export function TranspirationStill({ className }) {
  return (
    <svg viewBox="0 0 320 96" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {/* the fan, on the left */}
      <circle cx="44" cy="46" r="22" fill="#ffffff" stroke={LINE} strokeWidth="2.5" />
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <line
          key={angle}
          x1="44"
          y1="46"
          x2={44 + 17 * Math.cos((angle * Math.PI) / 180)}
          y2={46 + 17 * Math.sin((angle * Math.PI) / 180)}
          stroke={LINE}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      ))}
      {/* the tubing, with the bubble on it */}
      <rect x="86" y="40" width="170" height="14" rx="7" fill="#e0f2fe" stroke={LINE} strokeWidth="2.5" />
      <circle cx="150" cy="47" r="7" fill="#ffffff" stroke={LINE} strokeWidth="2" />
      {/* the ruler under the tubing */}
      <path d="M92 66 h158" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d={`M${100 + i * 28} 66 v${i % 2 ? 5 : 8}`} stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
      ))}
      {/* the leafy shoot at the right */}
      <path d="M262 46 v-34" stroke="#4d7c0f" strokeWidth="4" strokeLinecap="round" />
      <path d="M262 26 q-18 -4 -24 -16 q18 0 24 10 z" fill="#65a30d" />
      <path d="M262 16 q16 -6 22 -18 q-16 0 -22 9 z" fill="#4d7c0f" />
    </svg>
  );
}

export function RespirationStill({ className }) {
  return (
    <svg viewBox="0 0 320 96" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {[
        { x: 92, fill: "#facc15" },
        { x: 178, fill: "#7c3aed" },
      ].map((tube) => (
        <g key={tube.x}>
          <path d={`M${tube.x} 20 v46 a12 12 0 0 0 24 0 v-46`} fill="#ffffff" stroke={LINE} strokeWidth="2.5" />
          <path d={`M${tube.x + 2} ${48} v18 a10 10 0 0 0 20 0 v-18 z`} fill={tube.fill} />
          <rect x={tube.x - 2} y="14" width="28" height="6" rx="3" fill={LINE} />
          {[0, 1, 2].map((i) => (
            <ellipse key={i} cx={tube.x + 8 + (i % 2) * 10} cy={62 + Math.floor(i / 2) * 6} rx="4" ry="3" fill="#b45309" />
          ))}
        </g>
      ))}
      <path d="M60 84 h200" stroke={LINE} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export default function LabStill({ labKey, className }) {
  if (labKey === "photosynthesis_lab") return <PhotosynthesisStill className={className} />;
  if (labKey === "osmosis_lab") return <OsmosisStill className={className} />;
  if (labKey === "food_tests_lab") return <FoodTestsStill className={className} />;
  if (labKey === "transpiration_lab") return <TranspirationStill className={className} />;
  if (labKey === "respiration_lab") return <RespirationStill className={className} />;
  return <EnzymeStill className={className} />;
}
