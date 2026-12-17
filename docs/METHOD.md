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

## 8. A recut is not a missing figure

Two jobs look alike from a change file and are not:

- **Recut.** The asset exists and is wrong at its edges: it clips a label, or carries printed text the question does not need. The evidence is the asset beside the printed page, and the fix is a fresh cut of the same figure from the same page, verified by opening the finished file.
- **Missing figure.** The row stores no asset for a figure the question needs. The evidence is the printed page showing a figure the asset set does not contain, and the fix is a new cut, placed as a new figure part.

A recut can be checked against the asset it replaces. A missing figure has nothing to compare against, so it has to be checked against the page. Collapsing the two is how a row ends up with a picture of the page instead of the figure, or a recut of an asset that was never there.

## 9. Identity, content, and what an export can be trusted for

The 1,263-row export is a snapshot of values, and its ids and source codes no longer point at the rows they named. Live rows have been recoded, merged and repointed since. Two files built on export ids would have taken five published, correctly coded Q6 rows and filed them under Q2, Q4 and Q1. They were withdrawn before anything was applied.

- **Findings about what a paper prints:** mine, from the page.
- **Findings about which row holds which question:** stated as "the row whose stem begins X should be Qn(m)". Never an id, never a code. The writer resolves the row live.
- **Build files:** target described by paper, question, part and current stem. The writer places it.
- **Change files:** must carry the live id, the code, and the row's current stem as read, because the code is exactly what is wrong on a mis-filed row and a value match can land on the wrong row.

## 10. Detectors report their own faults

A mis-assembly sweep compared each row's stem against the question section it falls in, and reported 861 mismatches. Every one was the detector: the question-boundary parse was off by one, so Q2 rows came back as Q1. The number was withheld, not reported. Before any sweep's count is quoted, spot-check the detector against a paper whose answers are known.

## 11. An answer field holds only what the candidate supplies

Rule: an answer field holds only what the candidate supplies; anything the paper prints is quoted in the note, never in the answer. The check is: would a candidate write this string, character for character?

Six rows out of the 150 built tonight failed it, in four papers, and all six are fixed: w20_43 Q2(a) had the given first box letter R in a four-letter answer; w20_43 Q3(a)(i) had the given producers row in a three-value answer; s16_43 Q1(a) had a row marked (given on the page) inside a six-answer list; s16_43 Q3(a) opened with the two female gametes printed in the grid; m16_42 Q2(a) had the seven-letter sequence ADCFBGE when the candidate writes five letters; s16_42 Q1(c) had the given fifth table row in a four-row answer. Each one makes the grader compare against the wrong length. The first four were found by the parent asking about two of them; the last two by sweeping every built row for the trigger words and then reading each candidate.

Field length. A closed answer field holds exactly as many entries as the row's max_marks, one per mark: w20_43 Q2(a) now holds T S ; P Q against two marks, and s16_43 Q3(a) holds three labelled parts against three marks, with commas inside a group so no entry splits. A pool or a ladder keeps the pool the paper prints, with the cap stated in the note: w22_41 Q1(b)(i) holds seven letters against a four-mark ladder, and w20_43 Q2(c)(i) prints four points for two marks. Extra boxes a grid prints but the scheme does not mark go in the note, never in the field.

## 12. Conventions that exist because someone noticed

Each of these was a live fault found by looking, and each is now a rule for whoever authors the next file.

- **displayAnswer is one accepted value, never an "A / B" summary.** The matcher reads "a / b" as a list and requires both, so "diaphragm / external intercostal muscles" or "fat / lipid" is not itself a gradeable answer: a student who types exactly what the page shows them is marked wrong. Display only, so nothing is mis-scored today, but the trap is live for the next author. Three rows carry it: s26_41 Q2(c) r4_c0, s21_43 Q5(b) r0_c1 and r1_c1.
- **A converted row's max is re-read against the printed bracket, every time.** Two rows were converted onto a max that had never been checked: s20_41 Q1(a) sat at 2 against a printed [4], so a four-mark table could award at most half. A format change does not re-read the number that caps it, and the conversion file's own max is not the check; the bracket on the page is.
- **A row's code is a hint; its stem is the fact.** Four papers in one night had rows whose code, stem and scheme named three different parts. Where they disagree, the stem and the printed scheme decide, and the row is resolved live by stem.
- **A stem check cannot find a contaminated scheme.** In all four contaminated papers the stems were correct and only the schemes were wrong, copied from the other session's paper. Every row passes a stem sweep. The only detector is comparing the scheme against the printed scheme block, question by question.
- **AVP may repeat in a points list.** Two AVP points are the printed scheme, not a duplicate. A duplicate-point check that does not exempt AVP stops a correct row.
- **Marks on a cell inside a group are inert.** Proven through the loader on s26_41 Q2(c): a fully correct answer scores 2 and a one-cell-wrong answer scores 1, with the cell marks and with every cell mark deleted. So a grouped cell may carry marks without being counted twice, and the group is what pays.
- **A written row whose only table is a picture of a blank table is invisible to the sourceTableImage patch.** A written row has no options field to hide the image in, so the patch that fixed 25 rows could not see these. The only detector is eyes on the image, which is why the table census needs the eye pass and not just a query.

---

# The 0610 bank audit: images, schemes, options and headers

The document below is the audit's own method for the bank-wide pass. It sits after the Paper 4 audit and build notes because it covers the wider set: the image queue, the scheme and points work, the option-text and header instruments, and the counts behind each.

## 0610 Paper 1 audit — method

## Scope
- Batch 1 (this file set): the 288 Paper 1 rows the public anon key returns (the four free topics).
- Batch 2 onward: all 2,347 published Paper 1 rows from `docs/audit/export/paper_1.json`.

## Sources
- Rows: `questions` table via the public anon key (batch 1); the writer's export (batch 2).
- Papers: Cambridge 0610 Paper 1 question papers and mark schemes (0610/{11,12,13} for every
  session in the bank), downloaded as PDF from bestexamhelp.com, one file per component.
  Local copies: `/tmp/papers/<code>_qp_<variant>.pdf` and `<code>_ms_<variant>.pdf`.
- Nothing in the row was used to decide what the paper says.

## Steps per row
1. **Locate the question in the paper.** Split the question-paper text into questions 1-40 by the
   printed question numbers (all 68 papers resolve to exactly 40). Record the PDF page.
2. **Stem, word for word.** Tokenise the row stem and the paper block; run a sequence diff
   (`difflib`) and report tokens the paper has and the row lacks, and tokens the row has that the
   paper does not. Figure and table labels sit inside the paper block, so a missing token is only a
   lead: each candidate is then read on the rendered paper page before it is called a defect.
3. **Task-sentence test.** For every sentence in the paper block that asks something, check the last
   five words of that sentence against the row stem. A row whose stem stops before the question is
   the truncation defect.
4. **Options.** For `mcq`, each row option text is compared with the paper's option text for the same
   letter. For `mcq_table`, headers and the yes/no grid are compared with the printed table.
5. **Mark scheme.** The official mark-scheme PDF is parsed into question->key for all 40 questions
   (two-column layout for 2016-2019, single column after). `correct_option` is compared with the key.
6. **Format.** `format` is checked against the shape of the paper question (MCQ with four printed
   options, printed table with yes/no cells, picture options).
7. **Images.** Row images are downloaded and (a) OCR'd for foreign text, (b) checked for the A-D
   labels that picture-option questions depend on, (c) opened at full size and compared with the
   paper's figure before any statement about them is made. No image is called sound from a thumbnail
   or from a contact sheet.

## What is not claimed
- Any row not listed in `defects_batch1.*` was checked on steps 1-6 but is only reported as
  image-clean if it was opened at full size and logged in `image_log.*`.
- Watermarks from the papacambridge mirror are expected on the writer's own crops and are not
  reported as defects; the crops audited here come from a different mirror and carry no
  PapaCambridge watermark, which is why the watermark count in batch 1 is zero.

## Rules cleared, checked against the paper, to be passed silently from now on

1. A drawing that runs off the edge of the figure as printed on the paper page is not a crop fault.
   Checked on 0610_s20_11_q3 (root hair cell): the drawing is clipped by the paper's own layout, and the
   crop reproduces the page as printed. Pass.
2. A figure whose labels are words with no letters is by design when the stem asks for words rather than
   for labelled positions. Checked on 0610_s21_11_q4 (Euglena, labels "chloroplast", "nucleus" and so on,
   no letters anywhere in the paper). Pass.

## The letters question, answered for all three missing-label rows

Asked of each row: are the letters absent from the paper as printed, or only from our crop?

- 0610_w17_11_q4 and 0610_s18_11_q5: in the paper as printed, letters present; absent only from our crop.
  Both are re-cuts, nothing is missing from the source.
- 0610_w16_11_q3: the paper's figure carries no letters at all, by design; the letters are text at the ends
  of the key branches. The row's stem drops all four of them. So the fault is in the stem text, the image is
  correct, and no cleaner source is needed.
- Net: there is no row in this batch where the letters cannot be recovered. The "cannot be fixed" case is empty.

The w16_11_q3 stem is not in the 38-row truncated-stem list, because it does not stop mid-sentence: it stops
after a dot leader, so the truncation rule did not fire. It is a truncation all the same and belongs in the
change file as its own row.

## Why the truncated-stem count was 38 when the truth was 48

The truncation pass keys on a stem that stops mid-sentence: it measures whether the last thing in the stem
looks like the middle of a sentence. That is a description of the input it was given, not a measurement of
whether the paper's question is complete. A stem that stops after a dot leader looks finished, because the
paper's own formatting puts a dot leader at the end of every key branch. So the ten rows whose key branches
were cut at the leader read as complete to the check and as unanswerable to a student.

The corrected check keys on the paper instead of on the row: does the paper print anything after the point
where the row's stem stops. That question does not care how the row's text happens to end. Run that way it
returns 10 rows out of 10 keys in the bank, and all 10 are real.

The general form, for whoever runs the next pass: a check that describes its own input will always report a
number that looks like a result. Before reporting a count, say what the check keys on and confirm that the
thing it keys on is the thing being measured.

## Stem contamination, the class and what the check keys on

A contaminated stem runs past its own question into the next one, so a student reads the following question's
opening under the wrong question. It is more dangerous than a bad crop: a bad crop is visible, and a
contaminated stem reads like a hard question.

Two passes over all 2,347 rows, each row compared with its neighbours on the same paper:

1. Does the stem contain the next question's printed number followed by that question's opening words?
2. Does the stem contain the next or previous question's opening six words, with the number allowed to be
   missing, because normalising whitespace can drop it?

Result: 7 rows carry the next question's opening. 4 pairs contain each other's opening, which is a shared lead
sentence and correct for both rows, so the check has to look at direction: a shared opening hits in both
directions, a contamination hits in one. Zero stems contain a figure reference at all ("Fig." appears in no
Paper 1 stem), so the figure-reference half of the test had nothing to find.

The 7 carriers were already in the change file v1 and are correctly fixed there. The part v1 did not cover is
the other side of the same split. The boundary was placed one sentence late, so the sentence the carrier gained
is the sentence the next row lost. Of the 7 victims, 4 were intact anyway, 2 were already fixed in v1, and 1 was
new: s24_11_q38, which had lost the word "biodiversity" and read "on the and the number of bacteria". So a
contamination is never one row. Check the row that carries the text and the row that lost it.

## What the dot-leader scan caught, and what it did not

A scan for six or more consecutive dots in a stem returns 15 rows. 10 are the printed dichotomous keys whose
outcome letters were dropped, and those are real. The other 5 are "Which words complete gaps 1, 2 and 3"
questions whose stems carry gap markers written as "......1......", six dots each, which have nothing to do with
dot leaders. The detector keys on a formatting feature two different things share. The discriminator is whether
the dots end a branch and are printed to align an outcome, or sit inside a sentence around a gap number.

## Two more rules cleared against the paper

- A figure the paper itself prints running off its own edge is not our defect. Checked on s24_11_q5: the paper
  clips the root hair cell in its own layout, and our crop matches the paper exactly.
- Picture-option rows are supposed to carry near-identical layout assets, because the layout is the question.
  Within-row similarity above 0.93 fired 8 times; 7 were picture-option rows and correct, and the one real hit
  was the s22_13_q3 key split into three fragments.

## What the option-grid scan can and cannot do

369 Paper 1 rows store all four option texts empty. OCR-ing every asset and flagging anything with digits and
operators produced 31 candidates. All 31 were opened: zero defects, every one a picture option, mostly graphs
whose axis numbers are what the OCR saw. The one real row of this shape, s24_13_q6, was classified as a picture
by the same scan, because a typeset fraction is a horizontal bar and not a slash, so the operator test never
fired on it. It was found by opening it in a random batch.

So this scan ranks rows for the eye. It does not find the class. Anyone re-running it should treat the rows
it calls pictures as unexamined, not as cleared, because a low-contrast typeset grid and pure line art are
identical to a test that returns nothing.

State of the 369 as of this run: 1 defect (s24_13_q6), 54 picture options opened by eye and correct, and 314
rows that OCR read as pictures and that no one has opened. The 23 rows whose OCR returned nothing, the
highest-risk group, were all opened and all 23 were picture options. The 314 are unexamined, not cleared.

## The label class: population, detectors, and a completed pass (run 9)

Four instruments were built for this class. None of the first three can see it, and the
reason is structural, not a tuning problem.

1. **Empty-option OCR scan** (369 rows). Keyed on maths operators and digits in the asset
   OCR, to find options printed inside a picture. Produced 31 candidates, zero true
   positives. It ranks rows for the eye; it cannot find its class, because a typeset
   fraction bar is not a slash. The one real trapped-text row (s24_13_q6) was found by eye.

2. **Contact sheets**. Tell you what kind of image a row carries (diagram, photo, table,
   graph) and whether it is legible. They do not tell you whether the letters the question
   needs are inside the frame.

3. **Two stem-side detectors**.
   - Detector 1: stem names a capital letter and uses label language. 47 rows, every one
     carries its letters, no defects. It misses all three known missing-label rows: in
     w21_13_q4 and w17_11_q4 the letters are the MCQ option keys, and the stem names no
     letter.
   - Detector 2: stem says label, options carry text, asset OCR has no capital letter.
     24 rows, 2 defects (the two known ones), no new. It cannot see s18_11_q5, whose
     options are empty.
   - Detector 3 (stem names letters + asset OCR lacks them, any option shape): 25 rows,
     and it fails validation outright. Its core test, "the asset OCR lacks the letter",
     is not trustworthy: of the rows it flagged whose OCR showed zero capitals, the eye
     found the letters present in most of them. Tesseract at psm 6 routinely drops single
     large diagram letters with leader lines. A detector keyed on that signal measures the
     OCR, not the row.

**What replaced them.** The population itself is small enough to open: every row whose
stem contains the word label or labelled and that carries an asset. That is **93 rows**,
and it contains all three known defects. All 93 have now been opened by eye in sheets of
eight: 51 in the earlier passes (lab_paths, ml_paths, blank_paths) and 42 more in this
run (lab93_todo.txt, sheets /downloads/lb0.png to lb5.png).

Result: **3 defects in 93, all three already in the change files, zero new.**
- w21_13_q4 four leader lines, no letters (known, recut delivered)
- w17_11_q4 four leader lines, no letters (known, recut delivered)
- s18_11_q5 labelled plant cell, letters not in frame (known, in change file)

The remaining 90 rows show their letters, or carry their labels as words ("tissue 1",
"cuticle"), or are numbered 1-4, all of which is correct for them.

The class is exhausted for the full set: it cannot be cleared by any text-side or
OCR-side signal, and every row in it has now been looked at.

## The by-eye pass over the remaining image rows: order

Remaining image rows: 774 of 1,020 (246 opened by eye so far). Order is ranked, not
top-down, and recorded in /tmp/eye_order.tsv so the pass is resumable.

Rank key: length of asset OCR divided by length of stem, ascending. A frame that cut off
labels also cut off text, so a short OCR against a long stem is the best available
signal. Buckets: 30 rows with OCR of zero characters, 183 under 0.2, 179 from 0.2 to 0.5,
382 at 0.5 or above. Sheets are rendered eight rows at a time in this order
(/downloads/e0.png onward).

## The ranking, corrected by re-OCR (and what the correction is not)

The first ranking ran on OCR at psm 6 only, and psm 6 was already known to drop single
large diagram letters. So the low end of the order was suspect for an OCR reason rather
than a row reason. All 213 rows under 0.2 (the 30 at zero plus 183 below 0.2) were
re-OCR'd at psm 11 and psm 3, and the row's text taken as the union of the three passes.

38 of the 213 came back with real text. The pattern is specific: they are charts and
tables, where rotated axis labels and a non-uniform block defeat psm 6. 24 of them crossed
into the 0.5-and-above tranche, and the zero bucket emptied.

What this correction is for: **ranking only**. It moves rows to where the eye should look
first and it moves charts out of the front of the queue, because a chart with rotated axis
labels is a row that is least likely to be missing a label. It is not evidence about any
row. Recovering a letter from a second OCR pass does not show that no letter sits outside
the frame, and no row is cleared, downgraded or removed from the pass by it. "Re-OCR
improved the order" and "re-OCR cleared the row" are different claims, and only the first
is true here.

Corrected order: 774 rows at the time of the correction, 42 of them read before the
correction, 732 left: 150 under 0.2, 189 from 0.2 to 0.5, 393 at 0.5 and above. Sheets
render eight-or-fewer rows at a time in this order (/downloads/g0.png onward, index in
gindex.json).

## Tranche handover

The 0.5-and-above tranche (406 rows, computed on the corrected ratio; 24 rows moved into
it and none moved out) is exported as /downloads/paper1_eyepass_tranche_ge05.csv with row
id, paper, question, stem first line, asset filenames, ratio and the two character counts.
A second pair of eyes reads that tranche. This pass keeps the 0 to 0.5 half, which is the
higher-risk half, and does not slow down to coordinate.

## The fifth instrument: the answer key measures itself

There is a fifth check that returns a pass on these rows, and it is more dangerous than the
other four because it looks at the one thing a crop is most likely to have kept.

correct_option was compared with the official Cambridge mark scheme for all 2,347 Paper 1
rows: zero mismatches. That is a real result about the answer key. It says nothing about
whether the student can see the question.

0610_m18_12_q28 shows why. The page prints four option letters around the inheritance chart.
The stored crop kept C and lost A, B and D. The correct option is C. So a check phrased as
"is the answer present in the row" finds the answer, present and correct, on a row where
three of the four options are unreadable. It passes hardest on exactly the rows where the
student is worst off. An answer-key check keys on the answer, and the answer is the one label
a crop of the answer region keeps by construction. It is never evidence that a figure is
complete; only the page is.

## What the corrected order bought

One sentence, for the record: the row ranked near the top because the diagram carries almost
no text, which is the same property that made the chart-dominated first order push it to the
back. The ranking is now measuring the thing that matters rather than the thing that was easy
to count.

## The by-eye pass: the rate, in sheets

The sheet is the unit actually read (eight rows or fewer, rendered in the corrected order), so
the rate is quoted per sheet and per row.

Before the correction: 246 rows opened, 3 defects. That is 1 defect per 82 rows, 1.2%.

After the correction, in order, read to sheet g72 (73 sheets, 257 rows): 4 defects, all
crop-edge.
- 0610_w23_13_q14, tier 2, recut delivered
- 0610_m18_12_q28, tier 2, recut delivered
- 0610_w19_11_q10, tier 2, recut delivered
- 0610_w19_11_q31, tier 1, recut delivered

That is 1 defect per 18 sheets, or 1.6% of rows. At this size the difference from the
pre-correction rate is not a signal: three or four events cannot separate 1.2% from 1.6%. What
the corrected order has done is put the readable defects in front of the eye sooner, and put
the chart-heavy rows where a missing label is least likely at the back. It has not been shown
to raise the yield, and no claim that it did should be made from 257 rows.

## The answer-key check has two forms of the same blind spot, and a third found at g94

Form one: the crop keeps the answer letter and eats the other three, so the row offers one option where the paper offers four (0610_m18_12_q28, option letters A, B and D lost, correct option C intact).

Form two: the crop keeps the answer arrow and eats a different one, so the row still offers four options and prints three (0610_w25_11_q7, arrow C cut away below the artwork, correct option D inside the frame).

Form three: the crop takes one slice of an option diagram and drops its letter and its top row (0610_w19_12_q35, two assets that are the bottom of option A and the bottom of option C, each cut above the producers and consumers row and neither carrying its letter).

One rule covers all three: the answer-key check asks whether the correct option survives, and the fault lives in the options that did not. A check that keys on the answer cannot see a fault in the other options by construction. And a crop can eat a labelled element that sits entirely outside the figure's ink, not only a label in white space beside it, because arrow C on w25_11_q7 is below the artwork rather than next to it.

## The half closes at 381 rows, 9 defects, and the rate rises with the text-to-ink ratio

The low-ratio half of the corrected order is read: rows 1 to 381 (ratios 0.006 to 0.519), 98 sheets carrying a page row in the index plus 31 rows on pages that have none. Nine defects, 7 crop-edge and 2 stem-sliver, tiers 2 / 5 / 2.

The rate is not flat across the half. By block of twenty sheets: 1, 0, 1, 3, 3, and then 4 in the last twenty, which is 4 in 77 rows. Three of those four sit at ratio 0.490 or below, so the rise happens inside the band rather than at its edge.

The mechanism predicts the direction. A higher text-to-ink ratio means more of a figure's meaning sits in white space beside the artwork: option letters above it, a label to the left, a header row on top. A crop drawn to the ink is the instrument that deletes exactly those. So a rate that climbs with the ratio is the instrument behaving as described, not the tranche getting easier, and the 0.5-and-above tranche should be expected to be worse than this half, not better.

A ninth defect, of the same shape as w25_11_q7: 0610_s25_12_q25, letters A and B printed above the two top diagrams and cut away, C and D surviving, correct option C, tier 2, recut delivered.

## The empty-option class has no member without an image

The filter was: every option text empty, and n_images = 0. The count is zero. All 369 rows with empty option texts carry at least one image, and no mcq_table row has an empty option payload. So there is no row in Paper 1 that offers options and nothing to render them from. Every empty-option row is picture-carried, and its failure mode is therefore the image, which is what the image passes cover. A class that cannot exist is not a class that was cleared by reading; it is cleared by the census that shows it empty, and the census is the evidence.

## The repeated-option-text instrument, and the rate by evidence

The rule: a row whose four option texts are not all distinct. On a picture-option row that is the signature of a grid or a diagram whose text was reduced to a fragment, and the fault lands in the options the answer-key check cannot see. Population: the 2,347 rows. Yield: 17 rows, of which 10 are defects and 6 are clean, with 1 flattened-but-answerable row noted rather than written up.

The ten defects split by where the fault sits. One is a grid flattened to a single column where two pairs of options collide and the correct option's text contradicts the printed one (0610_s26_12_q6, tier 2; 0610_w22_13_q8, tier 2, both fixed in the row, not the image). Nine are crops: the crop kept the words and dropped the boxes, the arrows, the pot, or the option letters (s23_13_q37, w19_11_q35, w19_12_q35, s24_12_q27, s26_12_q31, w18_12_q8, w23_11_q21, s21_13_q12), all tier 1, each with a recut delivered.

The rate by evidence is the finding, not the count. Of the 17 rows, 1 was settled on the page's own text with no image involved, and that row holds no image. 4 were settled on asset OCR without opening the file, and none of the four is defective. 12 were settled by opening the asset, and 10 of those 12 are defective.

That is not a correlation, it is a demonstration. The instrument that does not open the file cannot see the fault. OCR clears a crop that deleted every box and every arrow as long as the words survive: 0610_w19_12_q35's asset is 462 by 211 pixels holding two arrows arriving at the word "decomposers" and nothing else, and it passes an OCR check because the word is there. A word is not a figure.

The recut recipe for this class, and the trap in it. Find the option letters with the page's word layer to locate the band, then take the union of the drawing rectangles and the word boxes inside that band, add 6 points, and render at 300 dpi. A text-only box cuts the artwork off. The trap is layout: 0610_w19_11_q35 prints its four diagrams stacked in one column while 0610_s23_13_q37 prints the same question as a 2x2 block, so a recut pair built by reasoning about the layout dropped B and D on one of them. Opening the files caught it. Every recut in this class was opened and read before it was listed.

## The grid header instrument: the header row can swallow the diagram's own labels

Population: 368 mcq_table rows carrying 981 header cells. The candidate pool was every cell that mixes a bare letter into prose or runs over five words: 119 cells.

The test keys on wording, not on position. Each cell's words had to appear together inside a printed window 62 points tall somewhere in its paper. 98 cells passed and were accepted as faithful in words. 21 failed and were read against the printed header block on their page. Twelve rows are defective, 20 cells: 2 tier 2 and 10 tier 3. Every fix is a replacement headers array.

What the check cannot see: a header that uses the right words on the wrong column, and a duplicate that is printed twice. The 98 passes are a statement about wording only.

The shape is single. The header cell absorbed the labels printed on the diagram or a sentence from the stem, and in two rows the words that carry the meaning were lost. 0610_s23_11_q7 lost the sucrose and water distinction between two columns; 0610_m22_12_q9 lost the distinction between the colour at the start and the final colour. The tier 3 rows keep their column meaning and carry extra words: m25_12_q8 and s20_11_q7 pulled the apparatus label "dialysis tubing acting as a partially permeable membrane" into the header row; s20_13_q18 pulled in X, Y, alveolus and capillary; w23_12_q6 pulled in "water" and "glass dish"; s23_11_q29 replaced the column number with a whole stem sentence.

A pattern that is not a defect and should not be normalised away: eight rows print a spanning header over two or more columns and store the spanning words plus the first sub-header in cell one (m21_12_q33, s20_11_q25, s26_11_q27, w16_13_q8, s20_13_q12, s23_11_q38, w24_11_q13, m21_12_q9). Every word is a printed word and the columns stay in order, so the rows are answerable. Normalising them is a separate decision.

## The 1,379 rows that no paper can settle

Of the 2,347 rows, 1,379 print a stem that the paper itself does not complete in words the export carries: the question's task sentence, or a table's cells, or the label set of a figure, exists only as artwork on the page. No amount of reading the paper's text layer settles whether those rows are complete, because the paper does not put the answer in the text layer either. They are settled by the image pass or not at all.

This is the paper's structural limit, not a gap in this audit that more work would close. Cambridge prints those questions as picture-carried questions; the row is right or wrong on whether the picture arrived. Stating it as a limit is the honest form: for those 1,379 rows, the image pass is the only instrument that exists, and any completeness claim about them that does not open the asset is a claim about text the paper never printed.

## One family, and the instrument scoreboard

The three text-side faults found tonight are one shape, and naming it once is what makes the next audit cheaper. The bank's text fields keep the words and lose the structure. A flattened grid keeps every cell's words and puts two rows in one column, so A and B read the same. A repeated option text keeps the words of one fragment and gives it to two options that differ only in which way the arrow points. A header cell that swallows the diagram's labels keeps every printed word and gives two columns that meant different things the same meaning: "movement of molecules" for both sucrose and water, the test reagent's colour for both the start and the final reading.

Every check that validates words passes all three. The cell is non-empty, the column count matches, every token is printed somewhere on the page, and the row is well-formed as data. What is wrong is the one thing a word check cannot hold: two things that meant different things now mean the same thing, and the student cannot tell which one to answer. The instruments that find it are the ones that compare a row against its page, not the ones that validate a row against itself.

The scoreboard, with the error measured in both directions where it was measured.

| instrument | population | flagged | true | false | what it keys on |
| --- | --- | --- | --- | --- | --- |
| repeated option text | 2,347 rows | 17 rows | 10 defects | 7 (6 clean, 1 noted) | four option texts not all distinct |
| grid header wording | 981 header cells in 368 rows | 21 cells from a 119-cell pool | 11 cells | 10 cells | the cell's words must appear together in a printed window |
| answer key against the official mark scheme | 2,347 rows | 0 mismatches | 0 | 0 | stored correct_option against the printed table |

Two numbers belong beside the header row of that table, because a flagged count without them describes its own input. The header test's pool rule proposed 119 of the 981 cells, and 4 defective cells were never proposed at all, so the pool rule is the binding limit there, not the window test. And the window test missed 4 in-pool defects, every one of them because the cell's words did appear together in a printed window: w21_11_q4's truncated header is a subsequence of the sentence printed in the stem directly above it. A test that asks "are these words printed near each other" cannot tell a header from the sentence above it.

The rate-by-evidence table for the image work, which is the sharpest thing measured tonight:

| evidence used to settle the row | rows | defective |
| --- | --- | --- |
| the page's own text, no image involved | 1 | 0 |
| asset OCR, file not opened | 4 | 0 |
| asset opened and read | 12 | 10 |

The middle row is the one to keep. OCR cleared 0610_w19_12_q35's asset, which is 462 by 211 pixels holding two arrows arriving at the word "decomposers" and nothing else, because the word is printed there. A word is not a figure, and the instrument that does not open the file cannot see a crop that deleted every box and every arrow.

## The duplicate-image instrument, and the two directions it failed in

A question can end up with the same figure twice. The obvious way to find that is image similarity: compare every pair of images on every row and flag the pairs that look alike. That was run over the 55 rows that hold more than one image, and it flagged 13. Nine of the 13 were not duplicates. They were A and B on one row against C and D on another: at a 64 by 64 greyscale thumbnail the two differ by a few letters, and s26_12_q31's pair scored 1.7, s23_13_q37's 2.0, w19_11_q35's 2.8, w19_12_q35's 3.0, w23_11_q21's 7.3, w24_32_q2_bi's 6.3 to 8.9, s24_12_q27's 11.3 and 11.9. The test could not separate "two figures that look alike" from "one figure twice".

The test that held was byte identity: two URLs on the same row whose downloaded bodies are the same length and the same bytes. That found 4, all on w19_42, all real, and all produced by one operator's habit rather than by a recut path: an upload under a clean name was appended to a row that already held the same bytes under a hashed name.

So the scoreboard gains a row, and it is the only instrument tonight that failed in both directions at once: it flagged 13 to find 4, so its false-positive rate is 69 per cent, and it would also have missed a genuine near-duplicate recut that changed a pixel. "I checked for duplicates by similarity" is what a careful person does and it is wrong. Compare bytes, not pixels, and treat a similarity score as a prompt to open both files, never as a finding.

## A replacement is a new object, and an overwrite cannot be audited afterwards

Uploading to a name that already exists does not reliably change what a browser receives. After one same-name upload the plain URL still returned the old 33,272 bytes while a cache-busted GET and a HEAD both returned the new 37,942, and that state lasted long enough that the row was reported fixed while a student was still being served the wrong figure.

The rule that follows is mechanical: a replacement gets a filename that has never been served. That also makes the write auditable, because the acceptance test becomes readable from the row alone: the array holds exactly one URL, that URL has never been referenced before, and it returns the byte size of the new object.

The other half is what an overwrite destroys. Six of tonight's writes went to a name that already existed. Each one now returns its new byte size, but the object's metadata keeps only the current size, so the old byte count is gone: for five of the six the honest record is "rewritten in place at 11:51 to 11:56, serving the new bytes now, old size unrecorded". A write that creates a new object leaves a before and an after that anyone can check later. A write that overwrites leaves only an after, and a claim about what a student saw during the window that cannot be settled.

## The condition lives in the state that feeds the render, one level out from the component that draws it

Two corrections in one afternoon, both mine, and neither of them was #310.

The dashboard crash was described correctly and confirmed by measurement: React error 310,
`useMascotState` at line 62 of Dashboard.jsx with the loading and error returns at 45 to 57, and the
fix moved the hook to 45. That one needs no lesson beyond the one it already carries: the stack trace
decided it, and the stack trace was available the whole time.

The two that were wrong were both about video controls, and both were claims made from reading one
component.

- "The Watch Video Explanation button renders on questions with no video." It does not. The call site
  gated it on `question.video_url`, one line above the component that was read.
- "The desktop video panel renders on every question at wide widths." It does not. The panel hangs off
  `wide`; `wide` is the desktop flag **and** the toggle state; the toggle starts false, and the only
  thing that turns it on is the button above, which exists only when the row has a video. The
  condition was in the state feeding the render, one level further out than the render itself.

Rule: before saying what a component does, read the call site and the state that feeds it, and prefer
a measurement on a running build to a reading of the source. Both wrong claims were acted on by
someone who would not re-check them, and the second was ruled on by the owner before the measurement
came back.
