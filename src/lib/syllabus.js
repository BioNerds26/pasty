// The "units" the study planner moves through, in teaching order.
//
// Both boards: one unit per chapter in the topics table, in chapter_number order.
//   Cambridge 0610: chapters 1 to 21.
//   Edexcel 4BI1:   chapters 1 to 16 (codes CH01 to CH16).

// topics: rows from the topics table for the student's board ({ id, code, chapter_number, title })
// Returns [{ n, label, title, topicId }] where n is the 1-based position.
export function buildUnits(board, topics) {
  const list = Array.isArray(topics) ? topics : [];
  return [...list]
    .sort((a, b) => a.chapter_number - b.chapter_number)
    .map((t, i) => ({
      n: i + 1,
      title: t.title,
      label: `${t.chapter_number}. ${t.title}`,
      topicId: t.id,
    }));
}
