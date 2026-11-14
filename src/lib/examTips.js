// Exam-technique tips shown on the Revision page.
// Timings differ between papers and years, so students are told to check their own paper.

export const COMMAND_WORDS = [
  ["State / Name / Give", "A short answer. No explanation needed."],
  ["Define", "A precise meaning in one sentence, using the key term."],
  ["Describe", "Say what you see or what happens, including any pattern in the data."],
  ["Explain", "Give the reason. Link cause and effect with 'because', 'so' or 'therefore'."],
  ["Suggest", "Apply your biology to an unfamiliar situation. More than one answer may be accepted."],
  ["Compare", "Give similarities and differences, with both sides in the same sentence: 'X has..., whereas Y has...'."],
  ["Calculate", "Show your working, give the answer with its unit, and round sensibly."],
  ["Outline", "The main points only, briefly."],
  ["Evaluate / Justify", "Weigh up the evidence and give a reasoned conclusion that uses data."],
];

export const EXAM_TIPS = {
  cambridge_0610: {
    name: "Cambridge IGCSE 0610",
    note: "Always check the time and marks printed on your own paper.",
    papers: [
      {
        key: "paper_2",
        icon: "timer",
        title: "Paper 2 · Multiple choice",
        summary: "40 questions in 45 minutes: about one minute each, with a few minutes spare.",
        tips: [
          "First pass: answer what you know quickly and mark the tricky ones. Come back to them at the end.",
          "Never leave a blank. There is no penalty for a wrong answer.",
          "Cover the options, think of your own answer from the question, then match it.",
          "Circle key words such as NOT, ONLY and EXCEPT before choosing.",
          "For tables and graphs, read the headings, axis labels and units before the options.",
          "Cross out options you know are wrong, then decide between the rest.",
          "Keep the last 3 minutes to check flagged questions and make sure every answer is filled in.",
        ],
      },
      {
        key: "paper_4",
        icon: "pen",
        title: "Paper 4 · Theory",
        summary: "Around 80 marks in 1 hour 15 minutes: roughly one minute per mark.",
        commandWords: true,
        tips: [
          "One mark = one distinct point. A 3-mark question needs three different points, not one idea said three ways.",
          "Use the exact scientific terms the mark scheme looks for: partially permeable membrane, active site, denatured, water potential.",
          "In data questions, quote figures from the graph or table with their units, and use them (for example the difference or the rate).",
          "On 'give two' or 'list' questions, write exactly the number asked. A wrong extra answer can cost you the mark.",
          "Use the number of marks and the lines given to decide how much to write.",
          "After each paper, mark yourself with the mark scheme and note the key words you missed.",
        ],
      },
      {
        key: "paper_6",
        icon: "flask",
        title: "Paper 6 · Alternative to Practical",
        summary: "Around 40 marks in 1 hour: about 1.5 minutes per mark.",
        tips: [
          "Drawings: sharp pencil, draw large, use single clear lines, no shading, and draw what you see rather than what you expect.",
          "Label lines: ruled, touching the part you are naming, and not crossing each other. Add a title or magnification if asked.",
          "Graphs: independent variable on the x-axis, dependent variable on the y-axis, both labelled with the quantity and unit.",
          "Choose a scale that uses more than half the grid, in easy steps (1, 2, 5 or 10). Plot carefully and follow the question: best-fit line, smooth curve, or ruled lines between points.",
          "Tables: independent variable in the first column, units in the column headings (not the cells), same decimal places down each column.",
          "Experiment design: name the independent and dependent variables, give at least two variables to keep constant and say how, and write the method as numbered steps another student could follow.",
          "Say how you will measure the result (with units), repeat the experiment and calculate a mean, and mention safety where relevant.",
          "Calculations: write the formula, show your working and give the unit. For percentage change use (change ÷ original) × 100.",
        ],
      },
    ],
  },

  edexcel_4bi1: {
    name: "Edexcel IGCSE 4BI1",
    note: "Edexcel papers are laid out differently from Cambridge. Use these tips on whichever question types appear, and check the time and marks on your own paper.",
    papers: [
      {
        key: "paper_2",
        icon: "timer",
        title: "Multiple-choice questions",
        summary: "A good pace is about one minute per question.",
        tips: [
          "Answer the easy ones first and mark the tricky ones to return to.",
          "Never leave a blank: guessing costs nothing, so always choose an answer.",
          "Think of your own answer before reading the options, then match it.",
          "Circle key words such as NOT, ONLY and EXCEPT.",
          "Read the headings, axes and units of any table or graph first.",
          "Eliminate options you know are wrong, then decide between the rest.",
        ],
      },
      {
        key: "paper_4",
        icon: "pen",
        title: "Written questions (structured and extended)",
        summary: "A good rule of thumb is about one minute per mark.",
        commandWords: true,
        tips: [
          "Match the number of different points to the marks: one mark is one clear point.",
          "Use the correct scientific terms rather than everyday words. Mark schemes look for them.",
          "In data questions, quote figures with units and use them in your answer.",
          "Longer questions (for example 6 marks) are usually marked by level of response. Jot a quick plan of linked points, then write them in a logical order.",
          "Read the question's command word first, and make sure your answer does what it asks.",
          "After each paper, mark yourself and note the key words you missed.",
        ],
      },
      {
        key: "paper_6",
        icon: "flask",
        title: "Practical and experiment questions",
        summary: "These test planning, recording and analysing results.",
        tips: [
          "Drawings: sharp pencil, large, single clear lines, no shading, and ruled label lines that touch the part.",
          "Graphs: independent variable on the x-axis, dependent on the y-axis, labelled axes with units, and a scale that fills more than half the grid.",
          "Tables: independent variable first, units in the headings, consistent decimal places.",
          "Experiment design: name the independent and dependent variables, state what you keep constant and how, and give a method in clear steps.",
          "Explain how you will make the results reliable: repeat, calculate a mean and spot anomalies.",
          "Calculations: write the formula, show your working, and include the unit.",
        ],
      },
    ],
  },
};
