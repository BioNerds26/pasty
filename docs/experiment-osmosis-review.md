# Osmosis and sucrose: the answers this experiment accepts

Everything below is what the virtual lab (`/experiments/osmosis`) treats as correct. It is written by
the agent that built the page, not by a biology teacher, so **every line is marked for review**
before the flag is switched on for students.

The page is behind the `osmosis_lab` switch in Admin -> Switches, which starts at **Admins only**.

## The language rule, applied here

Arabic is only what Dodo says out loud: her two scripts, the prediction question and its options, and
the line that answers his guess at the end. Every button, label, heading, the constants bar, the
table, the graph and its captions are English, because they are either the product's chrome or the
exam's language. The full rule, with the reasons, is in `docs/lab-language-rule.md`.

## 1. The design step (written here)

| Step | Question | Accepted | Marked for review |
| --- | --- | --- | --- |
| 1 | What will you change? | the concentration of the sucrose solution | yes |
| 2 | What will you measure? | the mass of the cylinder before and after | yes |
| 3 | What will you keep the same? | the length (2 cm), the time (one hour), the potato, and blotting it dry | yes |

The three constants are the three the paper's own mark scheme accepts when it asks which variables
were kept constant: "length / surface area (of cylinders); (soaking) time; type of potato / same
potato".

**Review question:** the bench holds four things fixed (length, time, potato, blotted dry). Blotting
is a method point rather than a variable. Should it be shown as a constant, or dropped from the bar?

## 2. The calculation the page marks

| Step | Accepted | Marked for review |
| --- | --- | --- |
| Percentage change | (final mass - initial mass) / initial mass x 100, to one decimal place | yes |
| Change in mass | final mass - initial mass, to two decimal places, negative for a loss | yes |

The page computes both itself from the student's readings, so a student who never ran a
concentration is asked about his own numbers rather than a fixed table.

**Review question:** is one decimal place the right precision for the percentage change at this
level, or does the paper accept whole numbers?

## 3. The readings (simulated, written here)

These are Cambridge's own readings from 0610/62 Feb/March 2021 Q1(d)(i), reused so that a student who
later meets that paper finds his own table in it.

| Sucrose / mol per dm3 | Initial mass / g | Final mass / g | Change / g | % change |
| --- | --- | --- | --- | --- |
| 0.00 | 2.13 | 2.29 | +0.16 | +7.5 |
| 0.20 | 2.05 | 2.08 | +0.03 | +1.5 |
| 0.40 | 2.52 | 2.42 | -0.10 | -4.0 |
| 0.60 | 1.68 | 1.52 | -0.16 | -9.5 |
| 0.80 | 1.56 | 1.32 | -0.24 | -15.4 |
| 1.00 | 2.51 | 2.08 | -0.43 | -17.1 |

A repeat at the same concentration gives a final mass within 0.02 g of the first, which is the
balance's own noise.

The reading that does not fit is the third run at 0.60 mol/dm3: 1.61 g, where the two before it said
1.52 and 1.53. The page offers to leave it out and the mean follows the student's decision; it never
leaves it out for him.

**Review questions:** is 1.61 g a plausible bad reading at that concentration, or is it so far out
that it reads as a typo rather than a mistake a student could make? And is "the cylinder was not
blotted dry" the reason a teacher would want the page to suggest, if it suggests one at all?

## 4. The isotonic point

The line crosses zero between 0.20 (+1.5%) and 0.40 (-4.0%), and the page reads it by straight-line
interpolation: 0.25 mol/dm3. The line on the graph says what that means in the student's own terms:
at that concentration the solution has the same water potential as the potato, so no water moved
either way.

**Review question:** the paper asks for a value read off the graph. Is interpolation the method he
wants taught, or does he want the student to read the crossing by eye and accept a range?

## 5. The real Paper 6 question at the end (from the bank)

Row: 0610/62 Feb/March 2021 Q1(d)(i), question id `188086a1-2329-4d9d-9fc5-c4cd43a4c643`. The row id is not filled in yet, because it is not published:
the lab ends at its results with the plain line the ending already prints, rather than promising a
question it cannot mount. The code declares the paper code, and the id goes in one field when the row
is published.

## 6. Known limits of the simulation

- The hour's soak is compressed into about three seconds on screen; the reading is the mass it would
  have had after the hour.
- Reading the balance is a tap on the first trial only; every trial after that records itself.
- The cylinder's drawn width follows the change in mass, but it is capped, so a 17% loss and a 20%
  loss look the same.
- The page does not check the student's reason for leaving a reading out. It offers the decision and
  records it; the reasoning is his to give.
