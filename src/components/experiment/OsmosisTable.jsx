// src/components/experiment/OsmosisTable.jsx
//
// The results table for the osmosis lab: one row per concentration, five columns, and the derived
// value the paper marks (the percentage change) as a column of its own rather than a note under the
// table.
//
// A row is the mean of however many readings that concentration has, which is what a repeat is for.
// The unit lives in the column heading, never in the cell.
import { Fragment } from "react";

import { cx } from "../../lib/utils";

export default function OsmosisTable({ rows, pending, onToggleExclude }) {
  const byConcentration = new Map(rows.map((row) => [row.concentration, row]));
  const concentrations = [
    ...new Set([...rows.map((r) => r.concentration), ...(pending ? [pending.concentration] : [])]),
  ].sort((a, b) => a - b);
  const repeats = rows.some((row) => row.readings.length > 1);

  const signed = (value, digits) => {
    if (!Number.isFinite(value)) return "";
    const text = value.toFixed(digits);
    return value > 0 ? `+${text}` : text;
  };

  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <table className="w-full table-fixed border-collapse text-[13px]">
        <thead>
          <tr className="bg-muted/60 text-left text-[10px] font-semibold leading-tight text-muted-foreground">
            <th scope="col" className="w-[24%] px-1.5 py-2">
              Sucrose / mol dm⁻³
            </th>
            <th scope="col" className="px-1.5 py-2">
              Initial mass / g
            </th>
            <th scope="col" className="px-1.5 py-2">
              Final mass / g
            </th>
            <th scope="col" className="px-1.5 py-2">
              Change / g
            </th>
            <th scope="col" className="px-1.5 py-2">
              % change
            </th>
          </tr>
        </thead>
        <tbody>
          {concentrations.map((concentration) => {
            const row = byConcentration.get(concentration);
            if (!row) {
              return (
                <tr key={concentration} className="border-t border-border/70">
                  <td className="px-1.5 py-2 font-medium tabular-nums">{concentration.toFixed(2)}</td>
                  <td className="px-1.5 py-2 text-[11px] text-muted-foreground" colSpan={4}>
                    {pending?.text ?? "not run yet"}
                  </td>
                </tr>
              );
            }
            const outlier = row.readings.find((r) => r.outlier);
            return (
              <Fragment key={concentration}>
              <tr className="border-t border-border/70">
                <td className="px-1.5 py-2 font-medium tabular-nums">{concentration.toFixed(2)}</td>
                <td className="px-1.5 py-2 tabular-nums">{row.initial.toFixed(2)}</td>
                <td className="px-1.5 py-2 tabular-nums">{row.final.toFixed(2)}</td>
                <td className={cx("px-1.5 py-2 tabular-nums", row.change < 0 && "text-rose-700")}>
                  {signed(row.change, 2)}
                </td>
                <td className={cx("px-1.5 py-2 tabular-nums", row.percent < 0 && "text-rose-700")}>
                  {signed(row.percent, 1)}
                </td>
              </tr>
              {outlier && (
                <tr className="bg-amber-50/60">
                  <td colSpan={5} className="px-1.5 pb-2 text-[10px] leading-snug text-amber-900">
                    One reading did not fit:{" "}
                    <span className={outlier.excluded ? "line-through" : "font-semibold"}>
                      {outlier.final.toFixed(2)} g
                    </span>
                    {outlier.excluded ? " (left out of the mean)" : " (in the mean)"}.{" "}
                    {onToggleExclude && (
                      <button
                        type="button"
                        onClick={() => onToggleExclude(outlier.id)}
                        className="font-semibold underline underline-offset-2"
                      >
                        {outlier.excluded ? "Put it back" : "Leave it out"}
                      </button>
                    )}
                  </td>
                </tr>
              )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      {repeats && (
        <p className="border-t border-border/60 bg-muted/30 px-2 py-1.5 text-[10px] text-muted-foreground">
          Where you ran a concentration twice, the row is the mean of your readings.
        </p>
      )}
    </div>
  );
}
