// src/lib/labelDiagram.js
//
// "label_diagram": the figure keeps its own printed leader lines and letters
// (A, B, C ...), and the student only types the name of each part. This is the
// shape most 0610 labelling questions already have on paper, so nothing is
// drawn for the student and nothing is given away.
//
// options:
// {
//   "labels": [{ "letter": "A", "accepted": ["liver", "the liver"], "marks": 1 }],
//   "strictExact": false,
//   "prompt": "Name the structures labelled A, B, C and D."   // optional
// }

import { isCellAnswerCorrect } from "./completeTable.js";

export function normalizeLabelDiagramOptions(rawOptions) {
  let parsed = rawOptions;
  if (typeof rawOptions === "string") {
    try {
      parsed = JSON.parse(rawOptions);
    } catch {
      parsed = {};
    }
  }

  const strictExact = Boolean(parsed?.strictExact);

  const labels = Array.isArray(parsed?.labels)
    ? parsed.labels.map((l, i) => {
        const letter = String(l?.letter ?? String.fromCharCode(65 + i)).trim().toUpperCase();
        const acceptedRaw = Array.isArray(l?.accepted)
          ? l.accepted
          : l?.answer != null
            ? [l.answer]
            : [];
        const accepted = acceptedRaw.map((a) => String(a ?? "").trim()).filter(Boolean);
        return {
          id: l?.id ?? `label_${letter}`,
          letter,
          accepted,
          displayAnswer: l?.displayAnswer ? String(l.displayAnswer) : accepted[0] ?? "",
          marks: Number(l?.marks) > 0 ? Number(l.marks) : 1,
          strictExact: Boolean(l?.strictExact) || strictExact,
        };
      })
    : [];

  return { labels, strictExact, prompt: parsed?.prompt ? String(parsed.prompt) : null };
}

export function hasAnyLabelEntry(answers) {
  if (!answers || typeof answers !== "object") return false;
  return Object.values(answers).some((v) => String(v ?? "").trim().length > 0);
}

export function isLabelCorrect(label, rawInput) {
  return isCellAnswerCorrect(
    { kind: "short", accepted: label.accepted, strictExact: label.strictExact },
    rawInput
  );
}

export function gradeLabelDiagram(question, rawAnswers = {}) {
  const { labels } = normalizeLabelDiagramOptions(question?.options);
  const answers = rawAnswers && typeof rawAnswers === "object" ? rawAnswers : {};
  const maxMarks = Number(question?.max_marks) || labels.length || 1;

  const labelResults = {};
  let earnedRaw = 0;
  let totalRaw = 0;
  let correctLabels = 0;

  labels.forEach((label) => {
    const ok = isLabelCorrect(label, answers[label.letter]);
    labelResults[label.letter] = {
      isCorrect: ok,
      expected: label.displayAnswer,
      userValue: String(answers[label.letter] ?? "").trim(),
    };
    totalRaw += label.marks;
    if (ok) {
      earnedRaw += label.marks;
      correctLabels += 1;
    }
  });

  const score =
    totalRaw > 0 ? Math.min(maxMarks, Math.round((earnedRaw / totalRaw) * maxMarks)) : 0;

  return {
    score,
    maxMarks,
    isCorrect: labels.length > 0 && correctLabels === labels.length,
    correctLabels,
    totalLabels: labels.length,
    labelResults,
  };
}
