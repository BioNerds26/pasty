# Food tests: what this experiment treats as correct

Everything below is what the virtual lab (`/experiments/food-tests`) treats as correct. It is written
by the agent that built the page, not by a biology teacher, so **every line is marked for review**
before the flag is switched on for students.

The page is behind the `food_tests_lab` switch in Admin -> Switches, which starts at **Admins only**.

## The language rule, applied here

Arabic is only what Dodo says out loud: her two scripts, the prediction question and its options, and
the line that answers his guess at the end. Every button, label, heading, the grid, the bench and its
captions are English, because they are either the product's chrome or the exam's language. The full
rule, with the reasons, is in `docs/lab-language-rule.md`.

## 1. The four tests and their reagents

| Test | Reagent | Nutrient | Before (reagent's own colour) | Positive | Negative | Needs heat |
| --- | --- | --- | --- | --- | --- | --- |
| Iodine | iodine solution | starch | yellow-brown | blue-black | yellow-brown | no |
| Benedict's | Benedict's solution | reducing sugar | blue | brick-red | blue | yes, water bath 60-80 °C |
| Biuret | Biuret solution | protein | blue | purple | blue | no |
| Ethanol | ethanol, then water | lipid | clear | milky white (emulsion) | clear | no |

Rows read down the samples, A then B then C then D then E, and within a sample in the order the
tests are taught, whatever order the student tapped them in. A table that reads A, C, B is a fault in
the reading even when every cell is right, and a teacher reading it aloud stops at it.

The grid records two colours per row, before and after, and the page shows the reagent's own colour in
the tube while the test is running. The colour before is the same as the negative colour in all four
tests, which is the whole reason a colour that does not change means absent rather than "the test did
not work".

**Review questions:** the scheme accepts "orange-red" and "green/yellow" for Benedict's at low
concentrations, and this page offers orange and green as options but marks only brick-red as the
settled positive. Is that the right line? And is "yellow-brown" the negative the paper wants for
iodine on a food that contains no starch, or does it accept "brown" and "orange-brown" as well?

## 2. The four samples

| Sample | What it is | Starch | Reducing sugar | Protein | Lipid |
| --- | --- | --- | --- | --- | --- |
| A | potato | yes | no | no | no |
| B | egg white | no | no | yes | no |
| C | glucose solution | no | yes | no | no |
| D | cooking oil | no | no | no | yes |
| E | distilled water (control) | no | no | no | no |

The control's verdict is spoken only when all four reagents have been run on E. A control run with one
reagent says so, by name, and claims nothing about the other three: a half-run control that sounds
complete is more misleading than no control.

The control is the owner's decision, taken 26 December: without it a student cannot tell whether the
colour he saw came from the sample or from the reagent. The lab says so on the page: the colour the
reagent gives on water is the colour it gives on its own.

The letters are used instead of the food names so the student reads evidence rather than recognising
a food. The truth is shown nowhere until the lab is finished.

Sample C was milk when this lab was first written, because milk is a food a student recognises that
holds three nutrients at once. It is now a glucose solution: the sample Cambridge puts in front of a
student for a reducing sugar is a glucose solution, and the paper's four unknowns are one nutrient
each. A test holds that, so nobody turns one sample back into a mixture without the suite failing.

## 3. The conclusion column

A colour becomes a sentence: "starch present", "starch not present", or "reducing sugar present in a
small amount" for a colour that is neither end. The grid carries that sentence in every row, because
a colour with no conclusion is not a result.

**Review question:** is "present in a small amount" the phrasing he wants for a trace, or would he
say "present (trace)"?

## 4. The summary

"What your results say" is built only from the tests the student actually ran. A sample he has not
tested reads "not tested yet", never "contains nothing", and the page says so in one line under the
list.

**Review question:** should the page push him to finish all sixteen tests, or is four enough? At the
moment four unlocks the paper's question, which is the plan's rule that a lab cannot end before it
has produced a results table.

## 5. The real Paper 6 question at the end (from the bank)

Row: 0610/61 May/June 2022 Q1(b), "State how you could show that cooked rice contains starch". It is
published, and its id is looked up when the database owner sends it back; until then the id field is
null and the lab ends at its results with the plain line the ending already prints.

## 6. Known limits of the simulation

- The water bath takes about three seconds on screen; the colour is the one it would have given.
- The student chooses a test and a sample; the page does not model mixing two reagents or adding the
  wrong volume.
- A colour the student misreads is corrected once and then accepted, exactly as in the other labs:
  the point is to read an instrument, not to fail.
