# The potometer question, prepared for the bank

This is the question the transpiration lab is built on, taken from the paper itself and laid out the way
the bank stores a Paper 6 question. It is **not inserted**. The content agent inserts it; this file is
what he needs to do that without going back to the PDF.

## Where it comes from

0610/63, Paper 6, October/November 2023, question 2(b). Read from the question paper and the published
mark scheme, both downloaded and extracted on 26 December 2026. Question 2(b) is worth 11 of the
question's 18 marks.

The bank has no potometer question at all: all 442 published Paper 6 pages were searched for
"potometer" and "transpiration" and neither word appears. This is the missing content, not a missing
link.

## The shared stem

> Transpiration is the loss of water vapour from the leaves of a plant. A student used a potometer to
> investigate the effect of wind speed on transpiration.
>
> Fig. 2.2 shows part of the apparatus used. The air bubble in the tubing will move towards the leafy
> shoot because water moves into the stem when water is lost from the leaves.
>
> The student used this method:
>
> - Cut a leafy shoot from a plant.
> - Place the leafy shoot into the potometer.
> - Measure the distance the air bubble moves in five minutes at different wind speeds.
> - Maintain the temperature in the room at 25 °C and the relative humidity at 60%.
> - Repeat the investigation using five different leafy shoots. Each shoot must have the same number of
>   leaves.

**Figure 2.2** is a labelled drawing of the apparatus: fan, leafy shoot, petroleum jelly, bung, water,
tubing, ruler, air bubble. It has been cut out of page 12 of the paper and is delivered as
`docs/assets/potometer-fig-2-2.png` in this repository (1300 x 568, from a 200 dpi render of the page, cropped to the
figure and its caption). The full page is `qp63-page12-full.png` if a different crop is wanted. It still
has to be uploaded to storage before `stem_image_urls` can point at it.

## Table 2.1, the results

| Wind speed / km per hour | Distance the air bubble moved in five minutes / mm |
| --- | --- |
| 0 | 4.5 |
| 10 | 13.0 |
| 20 | 23.0 |
| 30 | 26.5 |
| 50 | 15.5 |

## The six parts, as six rows

The bank stores each sub-part as its own row, so this is six rows sharing the stem above. Codes follow
the bank's own shape, which is `0610_w23_63_q2_bi` and so on: the month is a letter, the variant is two
digits, and a roman sub-label is written without punctuation.

| source_code | sub_label | What it asks | Marks | Mark scheme accepts |
| --- | --- | --- | --- | --- |
| `0610_w23_63_q2_bi` | bi | State the dependent variable | 1 | distance (air bubble) moved, in five minutes / in a set time |
| `0610_w23_63_q2_bii` | bii | State two factors kept constant | 2 | any two of: temperature; same potometer; number of leaves; humidity; time (measured) |
| `0610_w23_63_q2_biii` | biii | Suggest the purpose of the petroleum jelly | 1 | airtight seal / prevent water loss / AW |
| `0610_w23_63_q2_biv` | biv | Explain why the student repeated the investigation | 1 | to identify anomalous results |
| `0610_w23_63_q2_bv` | bv | Plot a line graph of the data | 4 | 1 axes labelled with units to match the table headers; 2 suitable scale occupying at least half the grid both ways; 3 all five plots accurate to half a small square; 4 suitable line drawn |
| `0610_w23_63_q2_bvi` | bvi | Use the graph to estimate the distance at 15 km/h, showing how the estimate was obtained | 2 | value from the candidate's own graph in mm; indication on the graph of where the reading was taken |

## What I could not fill, and why

Everything below is inserted as **NULL with a note**, not guessed.

- `id`: a new uuid per row. The database owner generates these.
- `topic_id`: transpiration is not one of the four topics the bank currently carries (the four are
  Biological molecules, Movement into and out of cells, Characteristics and classification, Organisation
  of the organism). Whether transpiration belongs under "Movement into and out of cells" or needs a new
  topic is a product decision, and it is the owner's, not mine. NULL until he says.
- `format`: (i) to (iv) are written answers. (v) is a graph to draw and (vi) is a value read off it;
  the bank's existing formats may not cover either, so this is a decision, not a fill.
- `difficulty`, `hint`, `examiner_notes`, `is_free`: author's calls.
- `is_published`: false until someone reads it on the site.
- `mark_scheme_points`: the accepted answers above are the mark scheme's own words and are ready to be
  split into points; I have not split them because the splitting rule is the bank's, not mine.

## Why this question is worth inserting

The transpiration lab already reproduces this exact experiment and this exact table, so a student who
meets the question after the lab finds his own work in it. It also gives the lab its anchor, which is
the one thing that lab is missing, and it is the only one of the six labs whose subject has no question
in the bank at all.
