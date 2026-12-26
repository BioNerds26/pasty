# Enzyme and temperature: the answers this experiment accepts

Everything below is what the virtual lab (`/experiments/enzyme-temperature`) treats as correct.
It is written by the agent that built the page, not by a biology teacher, so **every line is
marked for review** before the flag is switched on for students.

The page itself is behind the `enzyme_lab` switch in Admin -> Test features, which starts at
**Admins only**.

## The language rule, applied here

Arabic is only what Dodo says out loud: her two scripts, the prediction question and its options, and
the line that answers his guess at the end. Every button, label, heading, the constants bar, the
table, the graph and its captions are English, because they are either the product's chrome or the
exam's language. The full rule, with the reasons, is in `docs/lab-language-rule.md`.

## 1. The design step (written here)

| Step | Question | Accepted | Marked for review |
| --- | --- | --- | --- |
| 1 | What will you change? | `temperature` (the water bath) | yes |
| 2 | What will you measure? | `time` (time for the starch to disappear) | yes |
| 3 | What will you keep the same? | `starch`, `enzyme`, `ph`, `volume` (all four) | yes |

A plan is a fair test only when exactly one thing changes. Anything else is refused after the
trial runs, with one button that puts the fair plan in place:

- leaving a variable out of the constants means it changes too, and the page says so in the
  student's own words ("You changed temperature and pH at the same time");
- measuring something the bench does not measure (`starch`, `enzyme`, `ph`) is refused;
- measuring a variable and holding it constant at the same time is refused.

**Review question:** is "time for the starch to disappear" the wording you want, or would you say
"time taken for the iodine to decolourise"?

## 2. The exit question on the student's own data (written here)

| Question | Accepted | Marked for review |
| --- | --- | --- |
| At which temperature did the enzyme work fastest? | the temperature with the shortest mean on the student's own graph (40 °C on the default path) | yes |

The answer is computed from the student's readings, not from a fixed number, so a student who
never ran 40 °C is asked about their own fastest point.

## 3. The readings (simulated, written here)

| Temperature / °C | Time / s | Note |
| --- | --- | --- |
| 10 | 118 | |
| 20 | 74 | |
| 30 | 52 | |
| 40 | 41, then 43 on the first repeat, then 79 on the second repeat | the 79 s reading is the deliberate anomaly the student excludes |
| 50 | 45 | |
| 60 | no change | the iodine stays blue: the enzyme is denatured |

**Review questions:** are these times plausible for amylase and starch at 1% starch, 1% enzyme,
pH 7.0, 5 cm³? Is 60 °C the right temperature to show denaturation with no change inside two
minutes, or should it be 70 °C? Is an optimum at 40 °C right for the amylase you would use?

## 4. The real Paper 6 question at the end (from the bank, not written here)

Row `58bc63f7-a856-483e-9239-2129703b105c`, Cambridge 0610/61 May/June 2022 Q1(a)(vi), one mark,
`complete_table`. The stem and the accepted answers are the bank's own:

- accepted: `thermostatically controlled water-bath`, `thermostatically controlled water bath`,
  `thermostatic water-bath`, `water-bath with thermostat`, `insulation`, `insulated jacket`,
  `lid`, `lagging`
- mark scheme point: any one from: thermostatically controlled water-bath; thermo-isolated
  container / insulated jacket / foam insulation; lid used on the water-bath

**Marked for review:** the accepted list above, because it is what the student's typed answer is
matched against. Note that it is read from the bank row at run time, so if the row changes the
experiment changes with it.

## 5. Known limits of the simulation

- The tube clears in about three seconds on screen; the reading is the time it would have taken.
- The graph plots a "no change" reading at the top of the axis as an open circle, not at 120 s.
- Excluding the anomaly is offered by the page but the reason is the student's to give; the page
  does not check that the reason is a good one.
