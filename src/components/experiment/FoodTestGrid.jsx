// src/components/experiment/FoodTestGrid.jsx
//
// The results grid for the food tests: one row per test the student ran, two colour columns and the
// conclusion, because a colour with no conclusion is not a result and a colour with no "before" is
// not an observation. The before column is the reagent's own colour in the tube; the after column is
// what the sample did to it.
//
// The paper's own food-test questions are tick tables and matching questions rather than number
// tables, and this is the shape they take: sample, test, what you saw, what it means.
import { colourHex } from "./FoodTestBench";

export default function FoodTestGrid({ rows = [] }) {
  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border bg-muted/30 px-3 py-4 text-[12px] text-muted-foreground">
        Your results appear here as you run the tests. Each row records the colour of the reagent in the
        tube before it reacts, and the colour after.
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <table className="w-full table-fixed border-collapse text-[13px]">
        <thead>
          <tr className="bg-muted/60 text-left text-[9px] font-semibold uppercase leading-tight tracking-tight text-muted-foreground">
            <th scope="col" className="w-[11%] px-1 py-2">
              Sample
            </th>
            <th scope="col" className="w-[19%] px-1 py-2">
              Test
            </th>
            <th scope="col" className="w-[21%] px-1 py-2">
              Before
            </th>
            <th scope="col" className="w-[21%] px-1 py-2">
              After
            </th>
            <th scope="col" className="px-1 py-2">
              Conclusion
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-border/70">
              <td className="px-1 py-2 font-medium">{row.sampleId}</td>
              <td className="px-1 py-2 text-[12px]">{row.testName}</td>
              <td className="px-1 py-2">
                <span className="inline-flex items-center gap-1 text-[11px] leading-tight">
                  <span
                    className="size-3 shrink-0 rounded-full border border-border"
                    style={{ backgroundColor: colourHex(row.before) }}
                    aria-hidden="true"
                  />
                  {row.before}
                </span>
              </td>
              <td className="px-1 py-2">
                <span className="inline-flex items-center gap-1 text-[11px] leading-tight">
                  <span
                    className="size-3 shrink-0 rounded-full border border-border"
                    style={{ backgroundColor: colourHex(row.colour) }}
                    aria-hidden="true"
                  />
                  {row.colour}
                </span>
              </td>
              <td className="px-1 py-2">{row.conclusion}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
