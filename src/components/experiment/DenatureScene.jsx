// src/components/experiment/DenatureScene.jsx
//
// What heat does to an enzyme, shown rather than said. The enzyme's active site is the notch the
// substrate has to fit into: at a temperature the enzyme can work at, the substrate slots in and is
// broken down; past the optimum the lips of the site splay apart, the substrate no longer fits, and
// nothing is broken down however long you wait.
//
// Additive: the enzyme page is the only thing that uses it.
export default function DenatureScene({ denatured = true }) {
  const lip = denatured ? 26 : 0;
  return (
    <svg viewBox="0 0 330 142" className="w-full" role="img" aria-label="An enzyme's active site changing shape in heat">
      {/* the enzyme */}
      <path
        d="M96 34 h138 a22 22 0 0 1 22 22 v44 a22 22 0 0 1 -22 22 h-138 a22 22 0 0 1 -22 -22 v-44 a22 22 0 0 1 22 -22 z"
        fill="#e0f2fe"
        stroke="#0369a1"
        strokeWidth="2"
      />
      {/* the two lips of the active site */}
      <g stroke="#0369a1" strokeWidth="2" fill="#bae6fd">
        <rect x="150" y="30" width="14" height="34" rx="5" transform={`rotate(${-lip} 157 64)`} />
        <rect x="166" y="30" width="14" height="34" rx="5" transform={`rotate(${lip} 173 64)`} />
      </g>
      <text x="150" y="136" fontSize="9" fill="#0369a1" textAnchor="middle">
        enzyme
      </text>

      {/* the substrate: it fits when the site is open, and is turned away when it is not */}
      <g>
        <polygon points="262,64 282,52 282,76" fill={denatured ? "#fca5a5" : "#22c55e"} stroke={denatured ? "#b91c1c" : "#15803d"} strokeWidth="1.5">
          {denatured ? (
            <animateTransform
              attributeName="transform"
              type="translate"
              values="0 0; 0 0; 14 -20; 14 -20"
              keyTimes="0;0.4;0.75;1"
              dur="2.6s"
              repeatCount="indefinite"
            />
          ) : (
            <animateTransform
              attributeName="transform"
              type="translate"
              values="0 0; -84 0; -84 0; 0 0"
              keyTimes="0;0.45;0.75;1"
              dur="3.2s"
              repeatCount="indefinite"
            />
          )}
        </polygon>
      </g>
      <text x="286" y="136" fontSize="9" fill="#64748b" textAnchor="middle">
        substrate
      </text>

      {denatured && (
        <text x="165" y="18" fontSize="10" fill="#b91c1c" textAnchor="middle" fontWeight="600">
          the active site has changed shape
        </text>
      )}
    </svg>
  );
}
