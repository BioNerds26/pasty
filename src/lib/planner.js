import { paperShort } from "./practice";

export const MIN_ATTEMPTS = 5; // answers needed on a syllabus before we build a plan
export const TARGET = 85; // accuracy we want in every chapter for an A*

export function bandOf(accuracy) {
  if (accuracy == null) return "new";
  if (accuracy < 50) return "weak";
  if (accuracy < 65) return "developing";
  if (accuracy < 80) return "good";
  return "strong";
}

// Splits a syllabus into chapters the student has tried (weakest first) and chapters not started.
export function rankChapters(stats, topics, board) {
  const seen = new Map(stats.byTopic.map((c) => [c.topic.id, c]));
  const attempted = [];
  const untouched = [];

  for (const topic of topics) {
    if (topic.board !== board) continue;
    const s = seen.get(topic.id);
    if (s) {
      attempted.push({
        topic,
        attempts: s.attempts,
        accuracy: s.accuracy,
        adjusted: s.adjusted,
        lastAt: s.lastAt,
      });
    } else {
      untouched.push({ topic, attempts: 0, accuracy: null, adjusted: null });
    }
  }

  // lowest (adjusted) accuracy first; ties go to the chapter with more evidence
  attempted.sort((a, b) => a.adjusted - b.adjusted || b.attempts - a.attempts);
  return { attempted, untouched };
}

// Chapters to study this week: weak ones first, then ones not started, then strong ones to fill up.
export function pickFocus({ attempted, untouched }, size = 4) {
  const weak = attempted.filter((c) => c.adjusted < 80);
  const strong = attempted.filter((c) => c.adjusted >= 80);
  return [...weak, ...untouched, ...strong].slice(0, size);
}

// One day of the week = one pattern entry. Each board only ever plans its own papers.
const PATTERNS = {
  cambridge_0610: [
    { slot: 0, kind: "mcq", paper: "paper_2" },
    { slot: 1, kind: "written", paper: "paper_4" },
    { slot: 2, kind: "practical", paper: "paper_6" },
    { slot: 0, kind: "revisit", paper: "paper_4" },
    { slot: 3, kind: "timed", paper: "paper_2" },
    { slot: 2, kind: "written", paper: "paper_4" },
    { slot: null, kind: "review", paper: null },
  ],
  edexcel_4bi1: [
    { slot: 0, kind: "practice", paper: "paper_1b" },
    { slot: 1, kind: "practice", paper: "paper_2b" },
    { slot: 2, kind: "practice", paper: "paper_1b" },
    { slot: 0, kind: "revisit", paper: "paper_2b" },
    { slot: 3, kind: "timedset", paper: "paper_1b" },
    { slot: 2, kind: "practice", paper: "paper_2b" },
    { slot: null, kind: "review", paper: null },
  ],
};

const MINUTES = {
  mcq: 45,
  written: 50,
  practical: 45,
  revisit: 35,
  timed: 30,
  review: 30,
  practice: 45,
  timedset: 35,
};

function stepsFor(kind, title, band, paper) {
  const paperName = paperShort(paper);
  switch (kind) {
    // Edexcel: question types vary within a paper, so the steps stay general
    case "practice":
      return [
        band === "weak" || band === "new"
          ? `Learn first: read your notes on ${title} or watch a video explanation (20 min).`
          : `Skim your notes on ${title} (10 min).`,
        `Do 10 ${paperName} questions on this chapter. Give one clear point for each mark.`,
        "Check the mark scheme and write down the key words you missed.",
      ];
    case "timedset":
      return [
        `Set a timer: answer 10 ${paperName} questions on ${title}, allowing about one minute per mark.`,
        "Flag any you are unsure of and come back to them at the end.",
        "Review every wrong answer and watch its video explanation.",
      ];
    case "mcq":
      return [
        band === "weak" || band === "new"
          ? `Learn first: read your notes on ${title} or watch a video explanation (20 min).`
          : `Skim your notes on ${title} (10 min).`,
        `Do 15 ${paperName} multiple-choice questions on this chapter, about one minute each.`,
        "For every mistake, write the correct idea in one line.",
      ];
    case "written":
      return [
        `Answer 3 ${paperName} questions on ${title}. Aim for one clear point per mark.`,
        "Check the mark scheme and underline the key words you missed.",
        "Rewrite your weakest answer using the mark-scheme wording.",
      ];
    case "practical":
      return [
        `Do 2 ${paperName} questions linked to ${title}.`,
        "Practise one skill: a labelled drawing, a graph or an experiment design (see the tips below).",
        "Compare with the mark scheme and note exactly where you lost marks.",
      ];
    case "revisit":
      return [
        `Redo the ${title} questions you got wrong earlier.`,
        "Explain each corrected answer out loud, as if teaching a friend.",
        "Finish with 5 new questions on the chapter to test it.",
      ];
    case "timed":
      return [
        `Set a timer: 20 multiple-choice questions on ${title} in 20 minutes.`,
        "Flag any you are unsure of and come back to them at the end.",
        "Review every wrong answer and watch its video explanation.",
      ];
    default:
      return [
        "Practise your wrong answers from this week.",
        "Check your progress on the dashboard.",
        "Pick next week's focus chapters from the ranking above.",
      ];
  }
}

// Year 9 Cambridge students get the Core papers in place of the Extended/Practical ones.
const CORE_SWAP = { paper_2: "paper_1", paper_4: "paper_3", paper_6: "paper_3" };

// Builds a 7-day plan starting today from the chapters to focus on.
// scope: the Core paper list for Year 9 Cambridge students (see useYear9Scope), or null.
export function buildPlan(focus, board, start = new Date(), scope = null) {
  if (focus.length === 0) return [];

  const pattern = PATTERNS[board] ?? PATTERNS.cambridge_0610;
  const coreOnly = Boolean(scope) && board === "cambridge_0610";
  return pattern.map((step, i) => {
    const stepPaper = coreOnly ? CORE_SWAP[step.paper] ?? step.paper : step.paper;
    const date = new Date(start);
    date.setDate(date.getDate() + i);

    const chapter = step.slot == null ? null : focus[step.slot % focus.length];
    const title = chapter?.topic.title;
    const band = bandOf(chapter?.accuracy);

    const link = chapter
      ? `/practice/session?mode=classified&topic=${chapter.topic.id}&paper=${stepPaper}`
      : "/practice/session?mode=wrong";

    return {
      index: i + 1,
      date,
      kind: step.kind,
      minutes: MINUTES[step.kind],
      chapter,
      band,
      steps: stepsFor(step.kind, title, band, stepPaper),
      link,
      linkLabel: chapter ? `Practise ${paperShort(stepPaper)}` : "Practise wrong answers",
    };
  });
}

// Today's tasks = day 1 of the plan (the plan always starts today). Shared by the Revision page and the
// Dashboard so both read the same source. Returns null until the student has answered MIN_ATTEMPTS questions
// on this syllabus, or when the syllabus has no chapters.
export function buildTodayTasks(stats, topics, board, start = new Date(), scope = null) {
  if (!stats || stats.attempts < MIN_ATTEMPTS) return null;
  const focus = pickFocus(rankChapters(stats, topics, board));
  return buildPlan(focus, board, start, scope)[0] ?? null;
}
