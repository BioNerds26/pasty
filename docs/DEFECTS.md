# Defects and traps

Problems found while building the rule-marked question kinds. Each entry says what breaks, where,
and what to do instead. A closed entry keeps its number.

## D1 · `question_format` has no value for three formats the admin form offers — every save fails

**Status:** open. **Found:** 2026-12-29.

`public.questions.format` is the enum `question_format`, and its values are:

```
mcq · written · tick_table · matching · mcq_table · complete_table · label_diagram
```

The admin form still offers `distinct_answers`, `numeric` and `comparison` as question types
(`src/lib/writtenFormats.js`, `WRITTEN_PAPER_FORMATS`, rendered by `src/components/admin/QuestionForm.jsx`).
Choosing one and saving sends a format the enum does not have, so Postgres refuses the whole insert:

```
22P02: invalid input value for enum question_format: 'distinct_answers'
```

Nothing was ever saved under those three values. Their readers (`validateFormatOptions`, the payload
builders, the card) are all in place and unused from the form's side.

**What to do:** either add the three values to the enum in a migration, or take them out of the form
until they are added. Do not author one and expect it to save.

**Why it matters beyond itself:** it is the same trap that caught `bank_selection` (D2). A kind that is
not in the enum can never be a `format`. It has to travel in `options.type`.

## D2 · A rule-marked kind written into `format` kills the insert

**Status:** fixed in this branch. **Found:** 2026-12-29.

The first version of the admin form and of the Paper 4 batch wrote `format = 'bank_selection'`. The
enum refused it, and because the refusal is on the whole statement, all 55 prepared rows would have
failed together.

**Now:** a rule-marked row is `format = 'written'` (the value a Paper 4 row has anyway) and carries its
kind in `options.type`. `src/lib/questionKind.js` reads `options.type` and nothing else, and
`QuestionCard` checks the kind before it ever looks at `format`.

## D3 · `format = 'written'` switched the AI grader on for a rule-marked question

**Status:** fixed in this branch. **Found:** 2026-12-29.

`AiGraderBox` showed its panel for any row with `format === "written"` and a text mark scheme, in Tutor
mode. Since a rule-marked row is now `written`, a student answering a bank-selection question with a
mark scheme on the row would have been offered AI grading on a question that is graded from its key.

**Now:** `AiGraderBox` also requires `!resolveQuestionKind(question)`, so a rule-marked question never
reaches the AI path.

**Rule for the next kind:** every reader of `format` is a place a new kind can leak into the wrong
behaviour. The known readers are listed in D4.

## D4 · Every place that reads `format` or `isMcq`

**Status:** reference. **Updated:** 2026-12-29.

| Where | What it does with `format` | Effect on a rule-marked row |
| --- | --- | --- |
| `src/components/QuestionCard.jsx:139-147` | `isMcq`, `isMcqTable`, … per format | none: the kind is checked first (line 689) |
| `src/components/QuestionCard.jsx:174` | `resolveQuestionKind(question)` | the only thing that decides a new kind |
| `src/components/AiGraderBox.jsx:442` | shows AI grading for `written` | closed by D3 |
| `src/lib/guest.js:192` | guest answers migrate only for `mcq` | fixed: a bank-selection answer now migrates (D5) |
| `src/pages/WelcomeChallenge.jsx:131` | pulls `format = 'mcq'` only | the new rows never appear there: intended |
| `src/components/admin/FreeTopics.jsx:26` | counts `format === 'mcq'` | the new rows are not counted as MCQ: correct |
| `src/lib/practice.js:209` | paper filter, not format | none |
| `src/lib/questionGuard.js:16` | `qa_status`, not format | none |

No query filters the practice path by format, so a new-kind row reaches a student without any query
change.

## D5 · A guest's bank-selection answer was dropped at sign-up

**Status:** fixed in this branch. **Found:** 2026-12-29.

`migrate()` re-marks a guest's answers from the key they picked, so it only accepted `format === "mcq"`.
A visitor who answered bank-selection questions and then registered lost those answers.

**Now:** `canRemarkFromStoredAnswer()` in `src/lib/guestResult.js` accepts any answer that carries a
picked key: multiple choice, and a bank-selection row. A typed equation is still left behind, because
there is no key to compare it with and saving it would record a right answer as a zero.
