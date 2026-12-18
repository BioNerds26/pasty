// src/components/experiment/LeafCrossSection.jsx
//
// The step between counting bubbles and understanding why light matters: what the pondweed is doing
// inside the leaf.
//
// A leaf cross-section, because that is the view the paper uses: a flat sheet of cells with the
// chloroplasts packed into the top layer, air spaces underneath, and a stoma letting carbon dioxide in
// and oxygen out. The bubbles the student counted are this drawing's output.
//
// Drawn flat and labelled, not shaded: at 360 px on a phone a label the student cannot read is worse
// than no label, so there are five and each points at one thing.
const LABEL = { fontSize: 8, fill: "#475569" };
const LEADER = { stroke: "#94a3b8", strokeWidth: 0.7, strokeDasharray: "2 2" };

function Chloroplast({ x, y, rotate = 0 }) {
  return <ellipse cx={x} cy={y} rx={3.1} ry={1.9} fill="#15803d" transform={`rotate(${rotate} ${x} ${y})`} />;
}

export default function LeafCrossSection({ className = "" }) {
  return (
    <svg
      viewBox="0 0 340 152"
      className={`w-full ${className}`}
      role="img"
      aria-label="A leaf in cross-section: palisade cells full of chloroplasts under the upper surface, air spaces and a stoma below, with light arriving from above"
    >
      <g stroke="#f59e0b" strokeWidth="1.4" strokeLinecap="round" fill="none">
        {[96, 112, 128].map((x, i) => (
          <g key={`ray-${x}`}>
            <line x1={x} y1={i === 1 ? 4 : 2} x2={x} y2={i === 1 ? 16 : 14} />
            <path d={`M${x - 2.6} ${i === 1 ? 13 : 11} L${x} ${i === 1 ? 17 : 15} L${x + 2.6} ${i === 1 ? 13 : 11}`} />
          </g>
        ))}
      </g>
      <text x="100" y="30" {...LABEL} fill="#b45309">light</text>

      <g fill="#f8fafc" stroke="#94a3b8" strokeWidth="1">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect key={`ue-${i}`} x={40 + i * 44} y={36} width={44} height={13} />
        ))}
      </g>

      <g fill="#ecfdf5" stroke="#6ee7b7" strokeWidth="1">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect key={`pal-${i}`} x={40 + i * 44} y={49} width={44} height={40} rx={3} />
        ))}
      </g>
      <g>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const x = 40 + i * 44;
          return (
            <g key={`cp-${i}`}>
              <Chloroplast x={x + 12} y={57} />
              <Chloroplast x={x + 26} y={61} rotate={20} />
              <Chloroplast x={x + 15} y={70} rotate={-15} />
              <Chloroplast x={x + 29} y={75} rotate={10} />
              <Chloroplast x={x + 20} y={83} rotate={25} />
            </g>
          );
        })}
      </g>

      <g fill="#f0fdf4" stroke="#86efac" strokeWidth="1">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <circle key={`sp-${i}`} cx={52 + i * 32} cy={i % 2 ? 108 : 102} r={9} />
        ))}
      </g>
      <g fill="#dbeafe" opacity="0.65">
        <circle cx={84} cy={104} r={2.4} />
        <circle cx={148} cy={106} r={2.6} />
        <circle cx={212} cy={103} r={2.4} />
      </g>

      <g fill="#f8fafc" stroke="#94a3b8" strokeWidth="1">
        <rect x={40} y={118} width={80} height={12} />
        <rect x={140} y={118} width={160} height={12} />
      </g>
      <g fill="#bbf7d0" stroke="#22c55e" strokeWidth="1">
        <ellipse cx={124} cy={124} rx={7} ry={6} />
        <ellipse cx={136} cy={124} rx={7} ry={6} />
      </g>

      {/* The pore itself, so the stoma reads as an opening and not as two green blobs. */}
      <ellipse cx="130" cy="124" rx="2.2" ry="4.2" fill="#166534" />

      <line x1="70" y1="42" x2="24" y2="32" {...LEADER} />
      <text x="4" y="28" {...LABEL}>upper surface</text>

      {/* one chloroplast in the left-hand column, named from the margin so nothing overlaps a cell */}
      <line x1="30" y1="64" x2="52" y2="57" {...LEADER} />
      <text x="4" y="68" {...LABEL}>chloroplast</text>

      {/* the leader comes in below the label, not through it: it used to cross the word and read as
          "pal|sade cell" */}
      <line x1="200" y1="62" x2="246" y2="57" {...LEADER} />
      <text x="248" y="54" {...LABEL}>palisade cell</text>

      <line x1="120" y1="126" x2="86" y2="140" {...LEADER} />
      <text x="44" y="144" {...LABEL}>stoma</text>

      <text x="146" y="146" {...LABEL}>CO2 in, O2 out</text>
    </svg>
  );
}
