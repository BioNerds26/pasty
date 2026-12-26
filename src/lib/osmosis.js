// src/lib/osmosis.js
//
// The third virtual lab: osmosis in potato cylinders, Paper 6 style. Pure on purpose (no React, no
// Supabase), so the flow and the numbers can be tested without a browser.
//
// EVERY NUMBER THIS FILE PRODUCES IS SIMULATED. The page says so wherever a reading appears.
//
// The simulated masses are Cambridge's own, from 0610/62 Feb/March 2021 Q1(d)(i): potato cylinders
// cut to 2 cm, weighed, left in six sucrose concentrations for an hour, then weighed again. The
// table the student builds here is the table that paper prints, so a student who later meets the
// question finds his own work in it.
//
// The shape is the one the two existing labs use, with one addition the plan asked for: two readings
// per trial (before and after), a derived value (the percentage change), a repeat, and an answer
// that is a value read off a graph rather than a value in a table.
//
// The anchor question is declared by its paper code and its row id is filled in when the row is
// published. Until then the lab ends at its results with the plain line the ending already prints,
// rather than promising a question it cannot mount.

export const OSMOSIS_EXPERIMENT = {
  id: "osmosis",
  title: "Osmosis and sucrose",
  path: "/experiments/osmosis",
  // 0610/62 Feb/March 2021 Q1(d)(i): the same six concentrations, the same 2 cm cylinders, the same
  // initial and final masses. The row is not published yet, so the id is deliberately null.
  anchor: {
    questionId: "188086a1-2329-4d9d-9fc5-c4cd43a4c643",
    code: "0610/62 Feb/March 2021 Q1(d)(i)",
  },
  bankQuestionCode: "0610/62 Feb/March 2021 Q1(d)(i)",
};

// What the bench holds fixed. The bar shows these the whole time: they are the "everything else
// stays the same" that makes it a fair test, and they are the three the paper's own mark scheme
// accepts when it asks which variables were kept constant.
export const OSMOSIS_CONSTANTS = [
  { id: "length", label: "Length", value: "2 cm" },
  { id: "time", label: "Soak", value: "60 min" },
  { id: "potato", label: "Potato", value: "same" },
  { id: "blot", label: "Blot", value: "dry" },
];

export const CONCENTRATIONS = [0, 0.2, 0.4, 0.6, 0.8, 1.0];

// The two sentences under the bench. Information, not a question.
export const WHAT_YOU_DO =
  "You are changing the concentration of the sucrose solution. You are measuring the mass of the potato cylinder before and after it soaks, and from those two numbers you work out the percentage change in mass.";
export const WHY_IT_IS_FAIR =
  "Everything else stays the same in every trial, the length of the cylinder, the hour it soaks, the potato it came from and the way it is blotted dry, and that is what makes it a fair test.";

// Cambridge's own readings: initial and final mass in g, for each concentration in mol/dm3.
const SIMULATED_MASS = {
  0: { initial: 2.13, final: 2.29 },
  0.2: { initial: 2.05, final: 2.08 },
  0.4: { initial: 2.52, final: 2.42 },
  0.6: { initial: 1.68, final: 1.52 },
  0.8: { initial: 1.56, final: 1.32 },
  1.0: { initial: 2.51, final: 2.08 },
};

// One reading per (concentration, attempt). Deterministic, so the same trial always gives the same
// number, and a repeat is close to the first without being identical: that is what a repeat is for.
//
// The third run at 0.60 mol/dm3 is the reading that does not fit: 1.61 g where the two before it
// said 1.52 and 1.53. The plan asks every quantitative lab for one reading like this, because
// recognising a bad reading and saying why is a Paper 6 skill in its own right. The page offers to
// leave it out, and the mean follows what the student decides.
const OUTLIER = { concentration: 0.6, attempt: 3, final: 1.61 };

export function readingFor(concentration, attempt = 1) {
  const base = SIMULATED_MASS[concentration];
  if (!base) return { initial: null, final: null, error: true };
  if (concentration === OUTLIER.concentration && attempt === OUTLIER.attempt) {
    return { initial: base.initial, final: OUTLIER.final, outlier: true, error: false };
  }
  const drift = attempt >= 3 ? 0.02 : attempt === 2 ? 0.01 : 0;
  const final = Math.round((base.final + drift) * 100) / 100;
  return { initial: base.initial, final, outlier: false, error: false };
}

// The percentage change the paper asks the student to calculate, to one decimal place, against the
// cylinder's own initial mass. A negative number means the cylinder lost mass.
export function percentChange(initial, final) {
  if (!Number.isFinite(initial) || !Number.isFinite(final) || initial <= 0) return null;
  const value = ((final - initial) / initial) * 100;
  // The epsilon matters: 2.425 is stored as 2.4249999999999998, and without it a mean of 2.42 and
  // 2.43 rounds down while the student, working on paper, rounds up.
  return Math.round(value * 10 + 1e-9) / 10;
}

// The balance as the student sees it: two decimal places, in grams.
export function massDisplay(grams) {
  return Number.isFinite(grams) ? `${grams.toFixed(2)} g` : "—";
}

// Reading the balance is a tap, not typing: the truth and three numbers a student could plausibly
// read off the same display, in ascending order so the right one is not always in the same place.
export function balanceChoices(truth) {
  if (!Number.isFinite(truth)) return [];
  const picked = [truth];
  for (const delta of [0.1, -0.1, 0.2, -0.2, 0.05]) {
    const value = Math.round((truth + delta) * 100) / 100;
    if (value <= 0 || picked.includes(value)) continue;
    picked.push(value);
    if (picked.length === 4) break;
  }
  return picked.sort((a, b) => a - b);
}

export function balanceHint(truth, tapped) {
  if (truth === tapped) return "";
  return `The balance reads ${massDisplay(truth)}. You tapped ${massDisplay(tapped)}: read the two decimals after the point, not the whole number alone.`;
}

// A row per concentration, in concentration order. The table builds itself from this.
export function tableRows(trials = []) {
  const byConcentration = new Map();
  for (const trial of trials) {
    if (!byConcentration.has(trial.concentration)) byConcentration.set(trial.concentration, []);
    byConcentration.get(trial.concentration).push(trial);
  }
  return [...byConcentration.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([concentration, readings]) => {
      const sorted = [...readings].sort((a, b) => a.attempt - b.attempt);
      const first = sorted[0];
      // A reading the student left out does not enter the mean; it is still in the table, struck
      // through, so the decision stays visible.
      const finals = sorted.filter((r) => !r.excluded).map((r) => r.final).filter((v) => Number.isFinite(v));
      const meanFinal = finals.length
        ? Math.round((finals.reduce((sum, v) => sum + v, 0) / finals.length) * 100 + 1e-9) / 100
        : null;
      return {
        concentration,
        initial: first?.initial ?? null,
        final: meanFinal,
        change:
          Number.isFinite(meanFinal) && Number.isFinite(first?.initial)
            ? Math.round((meanFinal - first.initial) * 100 + 1e-9) / 100
            : null,
        percent: Number.isFinite(meanFinal) && Number.isFinite(first?.initial)
          ? percentChange(first.initial, meanFinal)
          : null,
        readings: sorted,
        hasOutlier: sorted.some((r) => r.outlier),
      };
    });
}

// The isotonic point: the concentration where the line crosses zero, which is the concentration
// with the same water potential as the potato's cells. Read by straight-line interpolation between
// the two readings that straddle zero, which is what the paper asks the student to do.
export function isotonicPoint(rows = []) {
  const points = rows
    .filter((r) => Number.isFinite(r.percent))
    .sort((a, b) => a.concentration - b.concentration);
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    if (a.percent === 0) return a.concentration;
    if (a.percent > 0 && b.percent < 0) {
      const span = a.percent - b.percent;
      const value = a.concentration + ((b.concentration - a.concentration) * a.percent) / span;
      return Math.round(value * 100) / 100;
    }
  }
  const zero = points.find((r) => r.percent === 0);
  return zero ? zero.concentration : null;
}

// The one line the graph says when the line crosses zero, so the student does not have to work out
// what the crossing means.
export function isotonicLine(point) {
  if (!Number.isFinite(point)) return "";
  return `The line crosses zero at ${point.toFixed(2)} mol/dm³: at that concentration the solution has the same water potential as the potato, so no water moved either way.`;
}

// The paper's question needs one complete trial and no more: it is about the apparatus and the
// calculation, not about how many concentrations he got through.
export const enoughForQuestion = (trials = []) => trials.length >= 1;

// The answers this experiment writes itself, marked for the teacher's review. The bank question's
// own accepted answers come from the question row and are not written here.
export const ANSWER_REVIEW = [
  {
    id: "opening",
    where: "The two sentences under the bench",
    accepted: [
      "changing the concentration of the sucrose solution, measuring the mass before and after, everything else held",
    ],
    markedForReview: true,
  },
  {
    id: "calculation",
    where: "The percentage change column",
    accepted: ["(final mass - initial mass) / initial mass x 100, to one decimal place"],
    markedForReview: true,
  },
  {
    id: "isotonic",
    where: "The point where the line crosses zero",
    accepted: ["the concentration with the same water potential as the potato, about 0.25 mol/dm3"],
    markedForReview: true,
  },
];
