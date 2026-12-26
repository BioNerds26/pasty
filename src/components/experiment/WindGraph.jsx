// src/components/experiment/WindGraph.jsx
//
// The graph for the transpiration lab: distance the air bubble moved against wind speed, drawn from
// the student's own kept readings. The axes carry the paper's units, and once there is a value read
// off the line at 15 km/h the reading is drawn on the grid rather than only printed, because the mark
// scheme wants the student to show where he took it.

const W = 330;
const H = 230;
const PAD = { left: 40, right: 16, top: 16, bottom: 40 };

export default function WindGraph({ rows = [], estimate = null, estimateAtSpeed = 15 }) {
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const kept = rows.filter((r) => !r.excluded && Number.isFinite(r.distance));
  const maxDistance = Math.max(10, ...kept.map((r) => r.distance));
  const top = Math.ceil(maxDistance / 5) * 5;

  const xOf = (speed) => PAD.left + (speed / 50) * plotW;
  const yOf = (distance) => PAD.top + ((top - distance) / top) * plotH;

  const points = [...kept]
    .sort((a, b) => a.speed - b.speed)
    .map((r) => ({ x: xOf(r.speed), y: yOf(r.distance), speed: r.speed, distance: r.distance }));

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const yTicks = [0, top / 4, top / 2, (3 * top) / 4, top];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Distance the air bubble moved against wind speed">
      {yTicks.map((value) => (
        <g key={value}>
          <line x1={PAD.left} y1={yOf(value)} x2={W - PAD.right} y2={yOf(value)} stroke="currentColor" className="text-border" strokeWidth="1" />
          <text x={PAD.left - 5} y={yOf(value) + 3} textAnchor="end" className="fill-muted-foreground text-[9px] tabular-nums">
            {Math.round(value * 10) / 10}
          </text>
        </g>
      ))}

      {[0, 10, 20, 30, 40, 50].map((speed) => (
        <g key={speed}>
          <line x1={xOf(speed)} y1={PAD.top} x2={xOf(speed)} y2={H - PAD.bottom} stroke="currentColor" className="text-border/60" strokeWidth="1" />
          <text x={xOf(speed)} y={H - 24} textAnchor="middle" className="fill-muted-foreground text-[9px] tabular-nums">
            {speed}
          </text>
        </g>
      ))}

      <text x={(PAD.left + W - PAD.right) / 2} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[9px]">
        wind speed / km per hour
      </text>
      <text x="11" y={PAD.top + plotH / 2} textAnchor="middle" transform={`rotate(-90 11 ${PAD.top + plotH / 2})`} className="fill-muted-foreground text-[9px]">
        distance in 5 min / mm
      </text>

      {points.length > 1 && <path d={line} fill="none" stroke="currentColor" className="text-primary" strokeWidth="2" />}

      {points.map((p) => (
        <circle key={p.speed} cx={p.x} cy={p.y} r="3.5" className="fill-primary" />
      ))}

      {Number.isFinite(estimate) && (
        <g>
          <line x1={PAD.left} y1={yOf(estimate)} x2={xOf(estimateAtSpeed)} y2={yOf(estimate)} stroke="currentColor" className="text-amber-600" strokeWidth="1.2" strokeDasharray="3 3" />
          <line x1={xOf(estimateAtSpeed)} y1={yOf(estimate)} x2={xOf(estimateAtSpeed)} y2={H - PAD.bottom} stroke="currentColor" className="text-amber-600" strokeWidth="1.2" strokeDasharray="3 3" />
          <circle cx={xOf(estimateAtSpeed)} cy={yOf(estimate)} r="4" className="fill-amber-500 stroke-white" strokeWidth="1.5" />
          {/* The number sits clear of the point and the line: this is the value the paper's
              question turns on, so it has to be readable at a glance. */}
          <rect
            x={xOf(estimateAtSpeed) + 7}
            y={yOf(estimate) - 20}
            width="42"
            height="14"
            rx="3"
            className="fill-white"
            opacity="0.92"
          />
          <text x={xOf(estimateAtSpeed) + 11} y={yOf(estimate) - 10} className="fill-amber-800 text-[9px] font-medium tabular-nums">
            {estimate.toFixed(1)} mm
          </text>
        </g>
      )}
    </svg>
  );
}
