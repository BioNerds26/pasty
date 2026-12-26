# Respiration in seeds: what this experiment treats as correct

Everything below is what the virtual lab (`/experiments/respiration`) treats as correct. It is written
by the agent that built the page, not by a biology teacher, so **every line is marked for review**.

The page is behind the `respiration_lab` switch in Admin -> Switches, which starts at **Admins only**.

## The language rule, applied here

Arabic is only what Dodo says out loud. Every button, label, heading, the bench and the table are
English. The full rule is in `docs/lab-language-rule.md`.

## 1. The indicator

Hydrogencarbonate indicator, in the order it moves as carbon dioxide builds: **purple, red, orange,
yellow**. Purple is the colour with little carbon dioxide in the air above the liquid; yellow is a lot.

| Time after sealing / min | Tube A: living seeds | Tube B: boiled seeds |
| --- | --- | --- |
| 0 | purple | purple |
| 10 | red | purple |
| 20 | orange | purple |
| 30 | yellow | purple |

**THE COLOURS ARE SIMULATED.** The page says so. What is not simulated is the direction the indicator
moves, which is the standard school version of the test.

**Review question:** does he use hydrogencarbonate indicator at this level, or limewater? Limewater
goes milky rather than through four colours, and if that is what his students meet, this lab is
teaching a different test.

**Review question (second):** are the four colours the right granularity, or would he rather have
purple / red / yellow and no orange?

## 2. The control

Tube B holds the same seeds, boiled: dead, so they do not respire. Its job is to show that the colour
in tube A came from the living seeds and not from the indicator, the air, or the tube.

The page says, once there are readings: "Tube B stayed purple: boiled seeds do not respire, so the
colour in tube A came from the living seeds." If a reading ever made tube B change, the page says so
instead, and names the fault rather than hiding it.

**Review question:** is "boiled" the right way to kill the seeds for this level, or does he prefer
"seeds that have been soaked in ethanol" or "dead seeds" without saying how they were killed?

## 3. What the colour means

`no carbon dioxide released yet` for purple, `carbon dioxide being released` for red and orange, and
`carbon dioxide released` for yellow. The middle two are deliberately the same sentence: the paper does
not mark a difference between red and orange.

**Review question:** does the mark scheme want "respiration is happening" in the meaning column, or is
the carbon dioxide enough?

## 4. The question at the end

The paper's respiration practical is not in the bank, and I did not confirm its exact paper code, so
the anchor is declared with a null row id and a plain description rather than an invented code. The
lab ends at its results with the plain line the ending already prints.

**For the teacher:** if he wants this lab to end in a real question, the one I found while grounding
this is a respirometer with maggots and a moving drop of coloured liquid, with distances in millimetres
at five temperatures (20 to 40 °C) and a graph to plot. That is a different apparatus and a different
skill, and it would be a seventh lab rather than a change to this one.

## 5. Known limits of the simulation

- Thirty minutes take about two seconds on screen; the colour is the one it would have given.
- The student reads tube A's colour; tube B's colour is read off the bench and recorded with it.
- Nothing models the indicator going back, the tube leaking, or the seeds germinating.
