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

| Test | Reagent | Nutrient | Positive | Negative | Needs heat |
| --- | --- | --- | --- | --- | --- |
| Iodine | iodine solution | starch | blue-black | yellow-brown | no |
| Benedict's | Benedict's solution | reducing sugar | brick-red | blue | yes, water bath 60-80 °C |
| Biuret | Biuret solution | protein | purple | blue | no |
| Ethanol | ethanol, then water | lipid | milky white (emulsion) | clear | no |

**Review questions:** the scheme accepts "orange-red" and "green/yellow" for Benedict's at low
concentrations, and this page offers orange and green as options but marks only brick-red as the
settled positive. Is that the right line? And is "yellow-brown" the negative the paper wants for
iodine on a food that contains no starch, or does it accept "brown" and "orange-brown" as well?

## 2. The four samples

| Sample | What it is | Starch | Reducing sugar | Protein | Lipid |
| --- | --- | --- | --- | --- | --- |
| A | potato | yes | no | no | no |
| B | egg white | no | no | yes | no |
| C | milk | no | yes | yes | yes |
| D | cooking oil | no | no | no | yes |

The letters are used instead of the food names so the student reads evidence rather than recognising
a food. The truth is shown nowhere until the lab is finished.

**Review question:** milk gives a positive Benedict's because of lactose. Is lactose the example he
would choose for a reducing sugar, or would he rather the sugar sample were glucose solution, which
is what the paper usually uses?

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
