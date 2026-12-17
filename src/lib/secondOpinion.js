// A second opinion on a free-text table cell the matcher rejected.
//
// The matcher is deterministic: it accepts a wording, or it does not. When it does not, the
// student may still be right in their own words, so the cell is put to the AI examiner as a
// closed-set question - "do these words mean accepted answer #3, or none?" - and only a "yes"
// changes anything.
//
// Three rules this file exists to keep:
//   1. Every rejected cell in one submission is asked at the same time, behind ONE wait.
//   2. The wait is capped (4 s). What has come back by then is used; the rest stay wrong.
//   3. Any failure is a no-op. A timeout, an error, a refusal or a malformed reply leaves the
//      matcher's verdict exactly as it was. This can only turn a wrong into a right.
export const SECOND_OPINION_BUDGET_MS = 4000;

// cells: [{ cellId, answer, marks, expected }] straight from gradeCompleteTable(...).secondOpinion
// Returns the Set of cell ids the examiner accepted. Empty on any problem, which changes nothing.
export async function checkRejectedCells({ questionId, cells, budgetMs = SECOND_OPINION_BUDGET_MS, invoke } = {}) {
  const accepted = new Set();
  if (!questionId || !Array.isArray(cells) || cells.length === 0) return accepted;

  // Loaded only when a real call is made, so this module can be tested without a browser session.
  const call =
    invoke ??
    (async (body) => {
      const { supabase } = await import("./supabase");
      return supabase.functions.invoke("grade-answer", { body });
    });

  const askOne = async (cell) => {
    const answer = String(cell?.answer ?? "").trim();
    if (!answer) return; // a blank never becomes a mark
    try {
      const { data, error } = await call({
        action: "check_cell",
        question_id: questionId,
        cell_id: cell.cellId,
        answer,
      });
      if (error) return;
      if (data?.ok === true && data?.accepted === true) accepted.add(cell.cellId);
    } catch {
      // A failure is a no-op: the cell keeps the verdict the matcher gave it.
    }
  };

  const all = Promise.all(cells.map(askOne));
  let timer;
  const budget = new Promise((resolve) => {
    timer = setTimeout(resolve, Math.max(0, Number(budgetMs) || SECOND_OPINION_BUDGET_MS));
  });
  try {
    await Promise.race([all, budget]);
  } finally {
    clearTimeout(timer);
  }
  // Anything that has landed by now is in `accepted`; anything still in flight is ignored.
  return accepted;
}
