// src/components/experiment/LimitingFactorScene.jsx
//
// Why the rate stops rising, shown rather than said. Plenty of light is reaching the plant, but the
// carbon dioxide arrives through a narrow supply at a fixed rate, and once the light is bright
// enough the plant can only work as fast as the carbon dioxide arrives. That is what a plateau is.
//
// Additive: the photosynthesis page is the only thing that uses it.
export default function LimitingFactorScene({ limited = true }) {
  return (
    <svg
      viewBox="0 0 330 132"
      className="w-full"
      role="img"
      aria-label="Light reaching a plant in plenty while carbon dioxide arrives at a fixed rate"
    >
      {/* the lamp, still shining */}
      <circle cx="34" cy="40" r="11" fill="#fde68a" stroke="#b45309" strokeWidth="1.5" />
      {[0, 1, 2, 3].map((i) => (
        <line
          key={`ray-${i}`}
          x1="48"
          y1={32 + i * 7}
          x2="96"
          y2={28 + i * 10}
          stroke="#fbbf24"
          strokeWidth="1.8"
          strokeLinecap="round"
        >
          <animate attributeName="opacity" values="1;0.35;1" dur="1.6s" begin={`${i * 0.2}s`} repeatCount="indefinite" />
        </line>
      ))}
      <text x="52" y="74" fontSize="9" fill="#b45309">
        light: plenty
      </text>

      {/* the plant */}
      <line x1="150" y1="104" x2="150" y2="46" stroke="#166534" strokeWidth="3" strokeLinecap="round" />
      {[0, 1, 2].map((i) => (
        <line
          key={`leaf-${i}`}
          x1="150"
          y1={92 - i * 18}
          x2={i % 2 === 0 ? 168 : 132}
          y2={80 - i * 18}
          stroke="#15803d"
          strokeWidth="3"
          strokeLinecap="round"
        />
      ))}
      <rect x="126" y="104" width="48" height="14" rx="4" fill="#eaf1ff" stroke="#94a3b8" strokeWidth="1.5" />

      {/* the carbon dioxide arriving through a narrow supply */}
      <line x1="196" y1="70" x2="290" y2="70" stroke="#cbd5e1" strokeWidth="2" />
      <rect x="226" y="60" width="10" height="20" rx="3" fill="#94a3b8" />
      <rect x="242" y="60" width="10" height="20" rx="3" fill="#94a3b8" />
      <text x="243" y="98" fontSize="9" fill="#475569" textAnchor="middle">
        carbon dioxide, fixed supply
      </text>
      {[0, 1].map((i) => (
        <circle key={`co2-${i}`} cx="286" cy="70" r="4" fill={limited ? "#64748b" : "#0ea5e9"}>
          <animate attributeName="cx" values="286;200" dur={limited ? "3.4s" : "1.4s"} begin={`${i * 1.7}s`} repeatCount="indefinite" />
          <animate attributeName="opacity" values="0;1;1;0" dur={limited ? "3.4s" : "1.4s"} begin={`${i * 1.7}s`} repeatCount="indefinite" />
        </circle>
      ))}

      {limited && (
        <text x="165" y="18" fontSize="10" fill="#047857" textAnchor="middle" fontWeight="600">
          the light is no longer the limit
        </text>
      )}
    </svg>
  );
}
