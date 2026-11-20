// The "units" the study planner moves through, in teaching order.
//
// Cambridge 0610: one unit per chapter in the topics table (chapters 1 to 21).
// Edexcel 4BI1:   the database only has the 5 main topics, but the official specification splits them into
//                 22 smaller sub-topics. The planner uses those 22 so the student's pace makes sense; each one
//                 points at its main topic for the "Practise" button (questions are tagged to the main topic).

const EDEXCEL_UNITS = [
  ["1", "Characteristics of living organisms"],
  ["1", "Variety of living organisms"],
  ["2", "Levels of organisation"],
  ["2", "Cell structure"],
  ["2", "Biological molecules"],
  ["2", "Movement of substances into and out of cells"],
  ["2", "Nutrition"],
  ["2", "Respiration"],
  ["2", "Gas exchange"],
  ["2", "Transport"],
  ["2", "Excretion"],
  ["2", "Co-ordination and response"],
  ["3", "Reproduction"],
  ["3", "Inheritance"],
  ["4", "The organism in the environment"],
  ["4", "Feeding relationships"],
  ["4", "Cycles within ecosystems"],
  ["4", "Human influences on the environment"],
  ["5", "Food production"],
  ["5", "Selective breeding"],
  ["5", "Genetic modification"],
  ["5", "Cloning"],
];

// topics: rows from the topics table for the student's board ({ id, code, chapter_number, title })
// Returns [{ n, label, title, topicId }] where n is the 1-based position.
export function buildUnits(board, topics) {
  const list = Array.isArray(topics) ? topics : [];
  if (board === "edexcel_4bi1") {
    return EDEXCEL_UNITS.map(([code, title], i) => ({
      n: i + 1,
      title,
      label: `${i + 1}. ${title}`,
      topicId: list.find((t) => String(t.code) === code)?.id ?? null,
    }));
  }
  return [...list]
    .sort((a, b) => a.chapter_number - b.chapter_number)
    .map((t, i) => ({
      n: i + 1,
      title: t.title,
      label: `${t.chapter_number}. ${t.title}`,
      topicId: t.id,
    }));
}