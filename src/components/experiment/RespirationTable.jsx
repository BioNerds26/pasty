// src/components/experiment/RespirationTable.jsx
//
// The results table for the respiration lab: one row per time the student looked, the colour of each
// tube, and what the colour means. Rows read down the clock, whatever order he tapped them in.
import { indicatorHex } from "./RespirationBench";

export default function RespirationTable({ rows = [] }) {
  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border bg-muted/30 px-3 py-4 text-[12px] text-muted-foreground">
        Your readings appear here as you look at each tube.
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <table className="w-full table-fixed border-collapse text-[12px]">
        <thead>
          <tr className="bg-muted/60 text-left text-[9px] font-semibold uppercase leading-tight tracking-tight text-muted-foreground">
            <th scope="col" className="w-[16%] px-1.5 py-2">
              Time
            </th>
            <th scope="col" className="w-[26%] px-1.5 py-2">
              Tube A
            </th>
            <th scope="col" className="w-[26%] px-1.5 py-2">
              Tube B
            </th>
            <th scope="col" className="px-1.5 py-2">
              Meaning
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-border/70">
              <td className="px-1.5 py-2 font-medium tabular-nums">{row.minute} min</td>
              <td className="px-1.5 py-2">
                <span className="inline-flex items-center gap-1 text-[11px] leading-tight">
                  <span className="size-3 shrink-0 rounded-full border border-border" style={{ backgroundColor: indicatorHex(row.colourA) }} aria-hidden="true" />
                  {row.colourA}
                </span>
              </td>
              <td className="px-1.5 py-2">
                <span className="inline-flex items-center gap-1 text-[11px] leading-tight">
                  <span className="size-3 shrink-0 rounded-full border border-border" style={{ backgroundColor: indicatorHex(row.colourB) }} aria-hidden="true" />
                  {row.colourB}
                </span>
              </td>
              <td className="px-1.5 py-2 text-[11px] leading-tight">{row.conclusionA}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
