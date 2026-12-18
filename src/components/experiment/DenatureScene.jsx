// src/components/experiment/DenatureScene.jsx
//
// What heat does to an enzyme, drawn as the thing itself. The enzyme is one folded chain: an
// uneven globule with the active site split into its top edge, and the coils of the chain visible
// inside it. Past the optimum the split tears wider, the coils unwind and spill out of the tear,
// and the substrate has no slot left to sit in.
//
// Both states are drawn from the same outline so they read as one object changing.
const BODY = {
  folded:
    "M40 84 C34 64 44 40 66 30 C80 24 96 24 108 30 C120 35 130 35 140 31 L144 33 C145 46 145 58 148 66 C150 71 154 71 156 66 C159 58 159 46 160 33 L164 31 C176 25 194 26 206 34 C226 46 232 70 224 90 C216 108 196 116 172 118 C140 121 104 118 78 108 C56 100 44 94 40 84 Z",
  denatured:
    "M40 84 C32 62 44 38 66 28 C80 22 98 22 110 28 C116 31 122 36 126 42 C128 50 128 58 132 64 C136 71 142 72 146 66 C150 59 148 50 150 42 C152 34 158 28 166 24 C176 19 190 24 200 32 C218 44 228 66 222 88 C215 108 196 116 172 118 C140 121 104 118 78 108 C56 100 44 94 40 84 Z",
};

const COILS = {
  folded: [
    "M74 78 C80 70 86 84 92 76 C98 68 104 82 110 74",
    "M120 92 C126 84 132 96 138 88 C144 80 150 92 156 84",
    "M168 80 C174 72 180 86 186 78 C192 70 198 84 204 76",
  ],
  denatured: [
    "M74 80 C80 72 86 86 92 78 C98 70 104 84 110 76",
    "M116 92 C128 82 134 96 148 86",
    "M140 58 C132 48 146 42 140 32 C136 25 146 18 156 22",
    "M166 98 C180 88 192 102 206 90",
  ],
};

function Substrate({ denatured }) {
  const fill = denatured ? "#fecaca" : "#bbf7d0";
  const stroke = denatured ? "#b91c1c" : "#15803d";
  return (
    <g fill={fill} stroke={stroke} strokeWidth="1.5">
      <circle cx="262" cy="76" r="7" />
      <circle cx="275" cy="82" r="6.5" />
      <circle cx="287" cy="74" r="6" />
    </g>
  );
}

export default function DenatureScene({ denatured = true }) {
  const state = denatured ? "denatured" : "folded";
  return (
    <svg
      viewBox="0 0 330 142"
      className="w-full"
      role="img"
      aria-label={
        denatured
          ? "An enzyme whose active site has torn open in heat, its chain unwound, and a substrate that no longer fits"
          : "A folded enzyme with its substrate sitting in the active site"
      }
    >
      <path d={BODY[state]} fill="#e0f2fe" stroke="#0369a1" strokeWidth="2" strokeLinejoin="round" />

      <g fill="none" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round">
        {COILS[state].map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>

      {/* the active site, named from outside the outline so nothing sits on the drawing */}
      {denatured && (
        <>
          <path d="M236 26 L170 30" stroke="#b91c1c" strokeWidth="1" strokeDasharray="3 3" />
          <text x="238" y="24" fontSize="9" fill="#b91c1c" fontWeight="600">
            active site
          </text>
          <text x="238" y="35" fontSize="8.5" fill="#b91c1c">
            torn open
          </text>
        </>
      )}

      <text x="130" y="136" fontSize="9" fill="#0369a1" textAnchor="middle">
        enzyme
      </text>

      <g>
        <Substrate denatured={denatured} />
        <animateTransform
          attributeName="transform"
          type="translate"
          values={denatured ? "0 0; 0 0; 10 -16; 10 -16" : "0 0; -110 0; -110 0; 0 0"}
          keyTimes="0;0.4;0.75;1"
          dur={denatured ? "2.6s" : "3.2s"}
          repeatCount="indefinite"
        />
      </g>
      <text x="275" y="136" fontSize="9" fill="#64748b" textAnchor="middle">
        substrate
      </text>
    </svg>
  );
}
