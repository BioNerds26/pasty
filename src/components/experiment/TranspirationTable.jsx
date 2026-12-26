// src/components/experiment/TranspirationTable.jsx
//
// The results table for the transpiration lab: the wind speed the student set, the distance the
// bubble moved in five minutes, and the rate that distance gives.
//
// Rows read down the wind speeds, low to high, whatever order he ran them in. A reading he decided to
// leave out stays in the table struck through, because a decision the student took should still be
// visible after he has taken it.

export default function TranspirationTable({ rows = [], pending = null, onToggleExclude = null }) {
  if (rows.length === 0 && !pending) {
    return (
      <p className="rounded-xl border border-dashed border-border bg-muted/30 px-3 py-4 text-[12px] text-muted-foreground">
        Your readings appear here as you run the fan at each speed.
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <table className="w-full table-fixed border-collapse text-[12px]">
        <thead>
          <tr className="bg-muted/60 text-left text-[9px] font-semibold uppercase leading-tight tracking-tight text-muted-foreground">
            <th scope="col" className="w-[26%] px-1.5 py-2">
              Wind speed
            </th>
            <th scope="col" className="w-[30%] px-1.5 py-2">
              Distance in 5 min
            </th>
            <th scope="col" className="px-1.5 py-2">
              Rate
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-border/70">
              <td className="px-1.5 py-2 font-medium tabular-nums">{row.speed} km/h</td>
              <td className={`px-1.5 py-2 tabular-nums ${row.excluded ? "text-muted-foreground line-through" : ""}`}>
                {Number.isFinite(row.distance) ? `${row.distance.toFixed(1)} mm` : "—"}
              </td>
              <td className={`px-1.5 py-2 tabular-nums ${row.excluded ? "text-muted-foreground line-through" : ""}`}>
                {Number.isFinite(row.rate) ? `${row.rate.toFixed(1)} mm/min` : "—"}
                {row.excluded && <span className="ml-1 text-[10px] no-underline">(left out)</span>}
              </td>
            </tr>
          ))}
          {pending && (
            <tr className="border-t border-border/70 text-muted-foreground">
              <td className="px-1.5 py-2 tabular-nums">{pending.speed} km/h</td>
              <td className="px-1.5 py-2" colSpan={2}>
                {pending.text}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {onToggleExclude && rows.length >= 2 && (
        <div className="border-t border-border/70 bg-muted/30 px-2 py-2">
          <p className="text-[10px] leading-snug text-muted-foreground">
            One of these readings is the odd one: the last wind speed gives a shorter distance than the
            one before it. You decide whether it stays. Press to leave it out and the button changes to
            Keep, so you can put it back; the graph and the estimate follow whatever you decide.
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {rows
              .filter((row) => row.excluded || row === rows[rows.length - 1])
              .map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => onToggleExclude(row.id)}
                className={`inline-flex h-8 items-center rounded-lg border px-2 text-[11px] font-medium transition ${
                  row.excluded
                    ? "border-amber-400 bg-amber-50 text-amber-900"
                    : "border-border bg-card text-foreground hover:border-primary/60"
                }`}
              >
                {row.excluded ? "Keep" : "Leave out"} {row.speed} km/h
              </button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
