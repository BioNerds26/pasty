// src/components/experiment/PercentGraph.jsx
//
// The graph for the osmosis lab: percentage change in mass against sucrose concentration, drawn
// from the student's own rows. The zero line is the point of the whole experiment, so it is drawn
// as a line rather than left to the axis labels, and the crossing is marked once there are readings
// on both sides of it.
//
// A point that gained mass sits above the zero line, one that lost sits below, which is the picture
// the paper wants the student to read.
const W = 330;
const H = 220;
const PAD = { left: 38, right: 14, top: 14, bottom: 36 };

export default function PercentGraph({ rows, isotonic = null }) {
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const values = rows.map((r) => r.percent).filter((v) => Number.isFinite(v));
  const maxAbs = Math.max(6, ...values.map((v) => Math.abs(v)));
  const top = Math.ceil(maxAbs / 5) * 5;
  const bottom = -top;

  const xOf = (concentration) => PAD.left + (concentration / 1) * plotW;
  const yOf = (percent) => PAD.top + ((top - percent) / (top - bottom)) * plotH;

  const points = rows
    .filter((r) => Number.isFinite(r.percent))
    .sort((a, b) => a.concentration - b.concentration)
    .map((r) => ({ x: xOf(r.concentration), y: yOf(r.percent), concentration: r.concentration, percent: r.percent }));

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const zeroY = yOf(0);
  const yTicks = [top, top / 2, 0, bottom / 2, bottom];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Percentage change in mass against sucrose concentration">
      {/* the zero line: no change in mass */}
      <line x1={PAD.left} y1={zeroY} x2={W - PAD.right} y2={zeroY} stroke="currentColor" className="text-emerald-500/60" strokeWidth="1.5" strokeDasharray="4 3" />
      <text x={W - PAD.right} y={zeroY - 4} textAnchor="end" className="fill-emerald-700 text-[9px]">
        no change
      </text>

      {yTicks.map((value) => (
        <g key={value}>
          <line x1={PAD.left} y1={yOf(value)} x2={W - PAD.right} y2={yOf(value)} stroke="currentColor" className="text-border" strokeWidth="1" />
          <text x={PAD.left - 5} y={yOf(value) + 3} textAnchor="end" className="fill-muted-foreground text-[9px] tabular-nums">
            {Math.round(value)}
          </text>
        </g>
      ))}

      {[0, 0.2, 0.4, 0.6, 0.8, 1].map((c) => (
        <text key={c} x={xOf(c)} y={H - 20} textAnchor="middle" className="fill-muted-foreground text-[9px] tabular-nums">
          {c.toFixed(1)}
        </text>
      ))}
      <text x={(PAD.left + W - PAD.right) / 2} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[9px]">
        sucrose concentration / mol per dm³
      </text>
      <text x="10" y={PAD.top + plotH / 2} textAnchor="middle" transform={`rotate(-90 10 ${PAD.top + plotH / 2})`} className="fill-muted-foreground text-[9px]">
        % change in mass
      </text>

      {points.length > 1 && <path d={line} fill="none" stroke="currentColor" className="text-primary" strokeWidth="2" />}

      {points.map((p) => (
        <circle key={p.concentration} cx={p.x} cy={p.y} r="3.5" className="fill-primary" />
      ))}

      {Number.isFinite(isotonic) && (
        <g>
          <line x1={xOf(isotonic)} y1={PAD.top} x2={xOf(isotonic)} y2={H - PAD.bottom} stroke="currentColor" className="text-amber-600" strokeWidth="1.5" strokeDasharray="3 3" />
          <circle cx={xOf(isotonic)} cy={zeroY} r="4" className="fill-amber-500 stroke-white" strokeWidth="1.5" />
        </g>
      )}
    </svg>
  );
}
