# Transpiration and wind: what this experiment treats as correct

Everything below is what the virtual lab (`/experiments/transpiration`) treats as correct. It is
written by the agent that built the page, not by a biology teacher, so **every line is marked for
review** before the flag is switched on for students.

The page is behind the `transpiration_lab` switch in Admin -> Switches, which starts at **Admins only**.

## The language rule, applied here

Arabic is only what Dodo says out loud: her two scripts, the prediction question and its options, and
the line that answers his guess at the end. Every button, label, heading, the table and the graph are
English, because they are either the product's chrome or the exam's language. The full rule, with the
reasons, is in `docs/lab-language-rule.md`.

## 1. Where the numbers come from

The five readings are Cambridge's own, from **0610/63 Oct/Nov 2023 Q2(b), Table 2.1**: the distance an
air bubble moved in five minutes at five wind speeds, with the fan blowing at a leafy shoot in a
potometer.

| Wind speed / km per hour | Distance the bubble moved in 5 minutes / mm | Rate / mm per min |
| --- | --- | --- |
| 0 | 4.5 | 0.9 |
| 10 | 13.0 | 2.6 |
| 20 | 23.0 | 4.6 |
| 30 | 26.5 | 5.3 |
| 50 | 15.5 | 3.1 |

The rate column is not in the paper. It is the distance divided by the five minutes, and it is here
because the plan asks every lab for the rate of water uptake rather than only the raw reading. **The
page says everywhere that the readings are simulated, not measured.**

**Review question:** is the rate column wanted at this level, or does it turn a reading exercise into
an arithmetic one? It is one tap to hide if he would rather the table were exactly the paper's.

## 2. The constants

Room at 25 °C, humidity 60%, the same number of leaves on the shoot, five minutes on the stopwatch.
These are the four the mark scheme accepts for 2(b)(ii), and the bar shows them for the whole lab.

**Review question:** the mark scheme also accepts "same potometer" and "time". This page shows time
inside the constants and does not mention the same potometer, because the bench only has one. Should
it say so anyway, since the paper's answer accepts it?

## 3. The reading that does not fit

The last reading, 15.5 mm at 50 km/h, is lower than 26.5 mm at 30 km/h. The student decides whether to
keep it or leave it out, the table shows his decision, and the graph and the estimate follow it.

The page's own answer is **keep it**, and it says why: the rate has a maximum, and past it the shoot
loses water faster than it can take it up, so it closes its stomata and the loss slows. The paper's
mark scheme plots all five points, so dropping the last one would be a worse answer, not a better one.

This is the lab's one deliberate trap, and it is the reverse of the osmosis lab: there the reading that
does not fit is a bad reading to leave out, here it is real data to keep. That difference is the
lesson.

**Review question:** is "the stomata close" the explanation he wants at this level for the fall, or
would he rather the page say only that the rate has a maximum past a certain wind speed and leave the
mechanism to him?

## 4. The value read off the graph

The paper asks for the distance at 15 km/h, read from the student's own graph and shown on it. Between
13.0 mm at 10 km/h and 23.0 mm at 20 km/h a straight read gives **18.0 mm**, and the page draws that
reading on the grid once he has chosen it. The mark scheme accepts "value from candidate's graph", so
the page is checking the method (go up from 15, across to the line) rather than one number.

**Review question:** 18.0 mm assumes a straight line between the two points. Would he accept a curve
through all five, which would read slightly lower at 15 km/h? If so the accepted band should be stated
here rather than one number.

## 5. The real Paper 6 question at the end (from the bank)

Row: 0610/63 Oct/Nov 2023 Q2(b), the paper these readings come from. The question is not in the bank
yet, so the row id is null and the lab ends at its results with the plain line the ending already
prints.

## 6. Known limits of the simulation

- The five minutes take about three seconds on screen; the distance is the one it would have given.
- The student reads the bubble once per wind speed. The paper's method repeats with five shoots, and
  this lab does not model repeats; the fall at 50 km/h is real data, not a bad repeat.
- Nothing here models the shoot wilting, the water reservoir running dry, or a bubble that splits.
