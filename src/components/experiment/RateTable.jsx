// src/components/experiment/RateTable.jsx
//
// The results table for the photosynthesis lab: one row per reading, with the rate per minute
// worked out beside the count it came from. The unit lives in the column heading, never in the
// cell, which is what the paper asks for. Each distance's mean sits under its repeats.
//
// Additive: the enzyme lab's ResultsTable is untouched, and this file is not used by it.
import { Fragment } from "react";

import { cx } from "../../lib/utils";

export default function RateTable({ rows, pending, excludeId, onExclude, onRestore }) {
  const byDistance = new Map(rows.map((row) => [row.distanceCm, row]));
  const distances = [
    ...new Set([...rows.map((r) => r.distanceCm), ...(pending ? [pending.distanceCm] : [])]),
  ].sort((a, b) => a - b);

  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <table className="w-full table-fixed border-collapse text-sm">
        <thead>
          <tr className="bg-muted/60 text-left text-[11px] font-semibold text-muted-foreground">
            <th scope="col" className="w-[26%] px-2 py-2">
              Distance of lamp / cm
            </th>
            <th scope="col" className="w-[34%] px-2 py-2">
              Bubbles in 3 min
            </th>
            <th scope="col" className="px-2 py-2">
              Rate / bubbles per min
            </th>
          </tr>
        </thead>
        <tbody>
          {distances.map((distanceCm) => {
            const row = byDistance.get(distanceCm);
            const readings = row?.readings ?? [];
            return (
              <Fragment key={distanceCm}>
                {readings.map((r) => (
                  <tr key={r.id} className="border-t border-border/70 align-top">
                    <td className="px-2 py-2 font-medium tabular-nums">{distanceCm}</td>
                    <td className="px-2 py-2 tabular-nums">
                      <span className={cx(r.excluded && "text-muted-foreground line-through")}>{r.bubbles}</span>
                      {r.excluded ? (
                        <button
                          type="button"
                          onClick={() => onRestore(r.id)}
                          className="ml-1.5 text-[11px] font-medium text-primary underline-offset-2 hover:underline"
                        >
                          put back
                        </button>
                      ) : r.id === excludeId ? (
                        <button
                          type="button"
                          onClick={() => onExclude(r.id)}
                          className="ml-1.5 rounded-md border border-border px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:border-primary hover:text-primary"
                        >
                          exclude
                        </button>
                      ) : null}
                    </td>
                    <td className="px-2 py-2 tabular-nums text-muted-foreground">
                      {r.excluded ? "—" : Math.round((r.bubbles / 3) * 10) / 10}
                    </td>
                  </tr>
                ))}

                {pending?.distanceCm === distanceCm && (
                  <tr className="border-t border-dashed border-primary/60 bg-accent/40">
                    <td className="px-2 py-2 font-medium tabular-nums">{distanceCm}</td>
                    <td className="px-2 py-2 text-[12px] text-muted-foreground" colSpan={2}>
                      {pending.text ?? "recording…"}
                    </td>
                  </tr>
                )}

                {readings.length > 1 && (
                  <tr className="border-t border-border/40 bg-muted/30">
                    <td />
                    <td className="px-2 py-1.5 text-[12px] text-muted-foreground">
                      {row?.mean === null ? "no mean to take" : `mean ${row?.mean}`}
                    </td>
                    <td className="px-2 py-1.5 text-[12px] font-medium text-muted-foreground">
                      {row?.rate === null ? "—" : row?.rate}
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}

          {!distances.length && (
            <tr>
              <td colSpan={3} className="px-2 py-6 text-center text-[12px] text-muted-foreground">
                Your readings will appear here, one row each.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
