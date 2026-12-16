# Paper 4 audit and build: method notes

Running notes on how the Paper 4 rows are checked and built, so the next paper with the same trap is recognised instead of guessed at.

## 1. The text layer is not the paper

Four separate faults, all found by opening the rendered page:

- **Tables lose columns silently.** m16_42 Table 5.1 lost the molars and total teeth columns. s16_42 Table 5.1 kept the hormone names and one and a half of four data columns. A build from text looks complete and is wrong, which is worse than one that finds nothing.
- **Words drop out of stems.** s16_42 Q2(c)(i) is missing the word "and" between "with the toxin" and "cells without the toxin".
- **Internal markers sit in footers and leak into text.** 06_0610_42_2016_1.10 on every page of s16_42, 06_0610_43_2016_1.9 on s16_43, 06_0610_41_2016_1.15 which reached a live stem on s16_41. Strip any 06_0610 pattern, and say in the file note that it was stripped.
- **Marks go missing.** s23_42's Q7 [8] is absent from the text layer, which made the paper look like 72 marks.

Rule: every table and figure row is opened as an image before it goes into a build or a change file, and every stem is checked against the page.

## 2. Session and variant come from the footer

The footer prints the real code, for example 0610/42/F/M/16 for feb_mar variant 2 and 0610/43/F/M/16 for may_jun variant 3. The export's session column was wrong for m16_42, which it called may_jun.

## 3. Update in place, create only what is absent

Never a second row for a part that exists, never a part left empty because a row for it exists. A live row with an empty scheme is worse than a missing row, because a student can open it and get nothing back. Change files carry one field per row with the exact new value, no prose.

## 4. Scheme rules that constrain rather than list

- **Point lists with a maximum.** Most parts.
- **Max from each named part.** m16_42 Q3(d)(i): one mark from the stirrer, one from the jacket, one from the probes.
- **Max from either section.** s16_42 Q6(c): five marks with a maximum of three from symptoms and three from treatment, so the grader needs the constraint, not just the points.
- **Two headed lists with one maximum across both.** s16_43 Q2(b)(iii): an upwards list of five points and a downwards list of three, with a single max 2, so a candidate can take both marks from one list or one from each.
- **Either of two answers in one cell.** s16_43 Q1(a): F with diaphragm or G with external intercostal muscle.
- **Error carried forward.** s16_42 Q3(c)(ii) is marked ecf from (c)(i).

A scheme that exists and is wrong is in scope; the 807 empty schemes are a separate task. Scheme text is carried verbatim, and a guidance line the extract truncates is marked with ... and left unfinished rather than guessed.

## 5. Parts that need a format we do not have

Rule: a part degrades to a text row when every scheme point can still be earned in words, and stays counted as a hole when it cannot.

- **Holes:** m16_42 Q3(b)(ii) draw a line on Fig. 3.1; m16_42 Q6(b)(i) draw and annotate DNA; w20_43 Q4(b)(i) put an X on Fig. 4.3 at the lag phase; w20_43 Q4(b)(ii) complete the line on Fig. 4.3.
- **Degraded, not a hole:** s16_42 Q3(c)(iii) Punnett square, built as text asking for the gametes, genotypes, phenotypes and proportion; s16_43 Q3(a) sex-determination grid, answered as three marked parts; w22_41 Q1(b)(i) the seven-skull key, answered as seven letters scored on the printed ladder; w20_43 Q1(a) two seedling drawings, answered as two directions; w20_43 Q2(a) five-box sequence, answered as two marked pairs of letters; w20_43 Q3(a)(i) table to complete, answered as three values.
- **The register:** paper4_format_gaps.csv holds every one of these as a row, with the marks, why a typed answer cannot earn the mark, the asset that carries the part, and its status. Marks and counts live in that file and nowhere else: no prose copy of them exists, so there is only one place they can drift from.

## 6. Coverage

Every paper in the set prints 80 marks, checked question by question on all 74. The bank holds 3,017 marks across 75 paper codes, about half. 18 papers sit under 20 marks; 3 have no rows at all: s16_42 (now built), s16_43, w20_43.

## 7. Standing rules from the parent

- Report a number only if it can be defended; say "did not check" rather than "fine".
- Never trust a filename to say which figure an asset is; open it.
- No finding that removes or replaces something without the asset opened individually and the file named.
- Low rewording is a per-paper count, not a batch row.

## 8. Identity, content, and what an export can be trusted for

The 1,263-row export is a snapshot of values, and its ids and source codes no longer point at the rows they named. Live rows have been recoded, merged and repointed since. Two files built on export ids would have taken five published, correctly coded Q6 rows and filed them under Q2, Q4 and Q1. They were withdrawn before anything was applied.

- **Findings about what a paper prints:** mine, from the page.
- **Findings about which row holds which question:** stated as "the row whose stem begins X should be Qn(m)". Never an id, never a code. The writer resolves the row live.
- **Build files:** target described by paper, question, part and current stem. The writer places it.
- **Change files:** must carry the live id, the code, and the row's current stem as read, because the code is exactly what is wrong on a mis-filed row and a value match can land on the wrong row.

## 9. Detectors report their own faults

A mis-assembly sweep compared each row's stem against the question section it falls in, and reported 861 mismatches. Every one was the detector: the question-boundary parse was off by one, so Q2 rows came back as Q1. The number was withheld, not reported. Before any sweep's count is quoted, spot-check the detector against a paper whose answers are known.

## 10. An answer field holds only what the candidate supplies

Rule: an answer field holds only what the candidate supplies; anything the paper prints is quoted in the note, never in the answer. The check is: would a candidate write this string, character for character?

Six rows out of the 150 built tonight failed it, in four papers, and all six are fixed: w20_43 Q2(a) had the given first box letter R in a four-letter answer; w20_43 Q3(a)(i) had the given producers row in a three-value answer; s16_43 Q1(a) had a row marked (given on the page) inside a six-answer list; s16_43 Q3(a) opened with the two female gametes printed in the grid; m16_42 Q2(a) had the seven-letter sequence ADCFBGE when the candidate writes five letters; s16_42 Q1(c) had the given fifth table row in a four-row answer. Each one makes the grader compare against the wrong length. The first four were found by the parent asking about two of them; the last two by sweeping every built row for the trigger words and then reading each candidate.

Field length. A closed answer field holds exactly as many entries as the row's max_marks, one per mark: w20_43 Q2(a) now holds T S ; P Q against two marks, and s16_43 Q3(a) holds three labelled parts against three marks, with commas inside a group so no entry splits. A pool or a ladder keeps the pool the paper prints, with the cap stated in the note: w22_41 Q1(b)(i) holds seven letters against a four-mark ladder, and w20_43 Q2(c)(i) prints four points for two marks. Extra boxes a grid prints but the scheme does not mark go in the note, never in the field.

## 11. Conventions that exist because someone noticed

Each of these was a live fault found by looking, and each is now a rule for whoever authors the next file.

- **displayAnswer is one accepted value, never an "A / B" summary.** The matcher reads "a / b" as a list and requires both, so "diaphragm / external intercostal muscles" or "fat / lipid" is not itself a gradeable answer: a student who types exactly what the page shows them is marked wrong. Display only, so nothing is mis-scored today, but the trap is live for the next author. Three rows carry it: s26_41 Q2(c) r4_c0, s21_43 Q5(b) r0_c1 and r1_c1.
- **A converted row's max is re-read against the printed bracket, every time.** Two rows were converted onto a max that had never been checked: s20_41 Q1(a) sat at 2 against a printed [4], so a four-mark table could award at most half. A format change does not re-read the number that caps it, and the conversion file's own max is not the check; the bracket on the page is.
- **A row's code is a hint; its stem is the fact.** Four papers in one night had rows whose code, stem and scheme named three different parts. Where they disagree, the stem and the printed scheme decide, and the row is resolved live by stem.
- **A stem check cannot find a contaminated scheme.** In all four contaminated papers the stems were correct and only the schemes were wrong, copied from the other session's paper. Every row passes a stem sweep. The only detector is comparing the scheme against the printed scheme block, question by question.
- **AVP may repeat in a points list.** Two AVP points are the printed scheme, not a duplicate. A duplicate-point check that does not exempt AVP stops a correct row.
- **Marks on a cell inside a group are inert.** Proven through the loader on s26_41 Q2(c): a fully correct answer scores 2 and a one-cell-wrong answer scores 1, with the cell marks and with every cell mark deleted. So a grouped cell may carry marks without being counted twice, and the group is what pays.
- **A written row whose only table is a picture of a blank table is invisible to the sourceTableImage patch.** A written row has no options field to hide the image in, so the patch that fixed 25 rows could not see these. The only detector is eyes on the image, which is why the table census needs the eye pass and not just a query.
