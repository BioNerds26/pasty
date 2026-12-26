// src/components/experiment/FoodTestGrid.jsx
//
// The results grid for the food tests: one row per test the student ran, and the last column is the
// conclusion, because a colour with no conclusion is not a result.
//
// The paper's own food-test questions are tick tables and matching questions rather than number
// tables, and this is the shape they take: sample, test, what you saw, what it means.
import { colourHex } from "./FoodTestBench";

export default function FoodTestGrid({ rows = [] }) {
  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border bg-muted/30 px-3 py-4 text-[12px] text-muted-foreground">
        Your results appear here as you run the tests.
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <table className="w-full table-fixed border-collapse text-[13px]">
        <thead>
          <tr className="bg-muted/60 text-left text-[10px] font-semibold leading-tight text-muted-foreground">
            <th scope="col" className="w-[14%] px-1.5 py-2">
              Sample
            </th>
            <th scope="col" className="w-[24%] px-1.5 py-2">
              Test
            </th>
            <th scope="col" className="w-[30%] px-1.5 py-2">
              Colour seen
            </th>
            <th scope="col" className="px-1.5 py-2">
              Conclusion
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-border/70">
              <td className="px-1.5 py-2 font-medium">{row.sampleId}</td>
              <td className="px-1.5 py-2">{row.testName}</td>
              <td className="px-1.5 py-2">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-3 shrink-0 rounded-full border border-border"
                    style={{ backgroundColor: colourHex(row.colour) }}
                    aria-hidden="true"
                  />
                  {row.colour}
                </span>
              </td>
              <td className="px-1.5 py-2">{row.conclusion}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
