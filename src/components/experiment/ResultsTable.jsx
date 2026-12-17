// src/components/experiment/ResultsTable.jsx
//
// The results table builds itself from the readings the student records. The unit lives in the
// column heading, never in the cell, which is what the paper asks for. The row being filled in
// shows up as soon as the trial starts, and each temperature's mean sits directly under it.
import { Fragment } from "react";

import { cx } from "../../lib/utils";

export default function ResultsTable({ rows, pending, excludeId, onExclude, onRestore }) {
  const byTemp = new Map(rows.map((row) => [row.tempC, row]));
  const temps = [...new Set([...rows.map((r) => r.tempC), ...(pending ? [pending.tempC] : [])])].sort(
    (a, b) => a - b
  );

  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <table className="w-full table-fixed border-collapse text-sm">
        <thead>
          <tr className="bg-muted/60 text-left text-[11px] font-semibold text-muted-foreground">
            <th scope="col" className="w-[34%] px-2.5 py-2">
              Temperature / °C
            </th>
            <th scope="col" className="px-2.5 py-2">
              Time for the starch to disappear / s
            </th>
          </tr>
        </thead>
        <tbody>
          {temps.map((tempC) => {
            const row = byTemp.get(tempC);
            const readings = row?.readings ?? [];
            return (
              <Fragment key={tempC}>
                {readings.map((r) => (
                  <tr key={r.id} className="border-t border-border/70 align-top">
                    <td className="px-2.5 py-2 font-medium tabular-nums">{tempC}</td>
                    <td className="px-2.5 py-2 tabular-nums">
                      {r.noChange ? (
                        <span className="text-muted-foreground">no change</span>
                      ) : (
                        <span className={cx(r.excluded && "text-muted-foreground line-through")}>{r.seconds}</span>
                      )}
                      {r.excluded ? (
                        <button
                          type="button"
                          onClick={() => onRestore(r.id)}
                          className="ml-2 text-[11px] font-medium text-primary underline-offset-2 hover:underline"
                        >
                          put back
                        </button>
                      ) : r.id === excludeId ? (
                        <button
                          type="button"
                          onClick={() => onExclude(r.id)}
                          className="ml-2 rounded-md border border-border px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:border-primary hover:text-primary"
                        >
                          exclude
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}

                {pending?.tempC === tempC && (
                  <tr className="border-t border-dashed border-primary/60 bg-accent/40">
                    <td className="px-2.5 py-2 font-medium tabular-nums">{tempC}</td>
                    <td className="px-2.5 py-2 text-[12px] text-muted-foreground">
                      {pending.text ?? "recording…"}
                    </td>
                  </tr>
                )}

                {readings.length > 1 && (
                  <tr className="border-t border-border/40 bg-muted/30">
                    <td />
                    <td className="px-2.5 py-1.5 text-[12px] text-muted-foreground">
                      {row?.mean === null ? "no mean to take" : `mean ${row?.mean}`}
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}

          {!temps.length && (
            <tr>
              <td colSpan={2} className="px-2.5 py-6 text-center text-[12px] text-muted-foreground">
                Your readings will appear here, one row each.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
