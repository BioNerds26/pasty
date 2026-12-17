# Conventions

## Where clean question papers come from

CAIE question papers without the mirror's watermark:

```
host:  resources.pastpapersacademy.com
path:  resources/past-papers/cambridge/igcse/biology/<year>/<month>/0610_<s|w|m><yy>_qp_<var>.pdf
```

- Month is spelled out, and Feb/March is filed as `february`.
- Verified 2026-12-17: all 16 of the 2026 papers the bank holds fetched clean, zero watermark hits, correct page counts.
- Papers from 2025 and earlier on the other mirror are clean; every 2026 paper on it carries a "PapaCambridge" stamp on every page, which is why this matters.

**Rule:** an image cropped from a stamped page can carry the stamp into the product, so check every crop at full size with the corners in frame before upload, and prefer re-cropping from a clean source over editing the stamp out, because removing a grey stamp from a greyscale micrograph removes the pale detail with it.

## Figure and table crops

### Paper 1 and Paper 2 image work

Four conventions from the s26 clipping pass, the 41-row repair and the 68-row classification pass. Each entry names what broke, then the rule, then what it costs to skip it.

#### 1. A crop ends at the last line of the question, decided by content, not by distance from the page edge

What broke: a fixed bottom band (drop everything within 45 px of the page foot) was not enough. `0610_w19_21_q10` and `0610_w19_13_q17` kept the printed line "© UCLES 2019  0610/21/O/N/19  Turn over" inside the crop, because on those pages the footer band is taller than 45 px. `0610_s25_11_q40` pulled in the whole copyright paragraph at the foot of the page, because that paragraph starts higher up than any fixed band.

Rule: a question ends at the last line that belongs to it. Anything from the first footer or copyright line downward is dropped, and the match is on the text, not the position: ©, UCLES, "Turn over", a paper code of the form 0610/11/M/J/25, "Permission to reproduce", "University of Cambridge", "Cambridge Assessment", "Local Examinations Syndicate". Once one of those lines is seen, everything below it on that page is out of the crop.

Cost of skipping it: a student sees exam-board furniture inside a question image, and the copyright paragraph in particular makes a 40-word MCQ look like a wall of legal text. There is no fixed distance that works for every footer style, and there will always be a next style.

#### 2. A table's printed rules are part of the question; text extents are not the boundary

What broke: `0610_m22_12_q11` came out with the right-hand border of its table cut off. The crop's width was computed from the text extents only, and the table's vertical border rules were being filtered out as too small to matter, so the extent stopped at the last letter of "enzyme can be reused" and the table's right border fell outside the crop.

Rule: take the width from the printed rules as well as the text. Vertical rules (tall, thin) that overlap the question's band extend the crop's left and right extents; the guard then has nothing to flag.

Cost of skipping it: a table with a missing edge reads as a table that continues off the image, and a student cannot tell whether a column is absent or just cropped. The question looks finished, which is worse than looking broken.

#### 3. A table crop includes its caption line and stops at the table's own last printed rule

What broke: `0610_s21_32_q7ci` came out with the page number "121" clipped inside the bottom edge. The table's bounding box was padded by 10 px on every side, and the page number sits just below the table's bottom rule inside that padding. Separately, crops that began at the table's top rule lost the "Table 7.2" caption above it.

Rule: start the crop at the caption line above the table (any line containing "Table" within 40 px of the table's top), and end it at the table's own last horizontal rule, plus a few pixels, not at a fixed pad below the box.

Cost of skipping it: the caption is what tells a student which table a stem refers to when a question has two, and a clipped page number or stray glyph inside the image is the kind of defect that survives every automated check and only shows up when a person looks.

#### 4. When the "table" is a labelled diagram, a table-shaped crop cuts the labels

What broke: `0610_w19_61_q1_biii` is a chromatogram, not a table. The first crop, taken from the table-shaped bounding box, cut "the maximum distance moved by solvent S2 from the start line" in half and sliced the "drop of chlorophyll extract on the start line" label off at the bottom. The table finder had returned a four-cell box in the middle of the diagram and the crop followed it.

Rule: a figure is bounded by its labels, not by its box. Take the union of the figure's text labels and its drawn rules (plus the figure caption below it) and crop that.

Cost of skipping it: a figure that is present but unreadable is worse than a missing one, because it looks finished. The question it belongs to cannot be answered and nothing in the pipeline flags it.

### Paper 4 image and marking conventions

Rules learned the hard way, with the row that proved each one. Keep adding; each line exists because a plausible rule was silently wrong on one page.

#### Choosing a crop

1. **Crop the figure the question names, never the biggest block on the page.**
   A page can carry two figures, and the larger one is often not the one the part asks about. Read the printed question first and find its figure number, then crop that.
   Example: 0610_w19_41_q1_a. Page 2 of 0610_w19_qp_41.pdf carries Fig. 1.1 (four groups of arthropods) near the top and Fig. 1.2 (a dichotomous key) below it. The key is larger, so an area-based crop takes the key. q1(a) asks for features of myriapods and the other groups, so Fig. 1.1 is the correct image. A crop chosen by area gave the wrong figure with no visible error.

2. **Include the figure caption.** The stem refers to "Fig. 1.2" or "Table 2.1"; a crop that loses the caption costs the student the reference. Captions sit above tables and below diagrams, in a band of their own, so a band-based crop needs an extra look in both directions.

3. **Never edit a stamp or watermark out of a micrograph.** Re-crop from a clean copy of the paper instead.

4. **A figure the stem does not name and the question does not use should be removed**, logged under the same phase as the other image work.

#### Replacing an image in place

5. **Overwrite the existing object name.** The object name is the URL and the URL is what the chip parse and the practice query depend on. A re-crop of the same figure changes bytes, not the row: no `stem_image_urls` write, no URL change.

6. **Verify twice.** Look at the crop before uploading (full size, not a thumbnail), then fetch the public URL back with a cache-busting query string and compare checksums. A plain public URL serves the cached old bytes and will tell you the upload failed when it did not.

7. **Stale object names stay.** Some objects are named for the wrong kind of figure: 0610_w21_41_q5_b points at `..._table_5_1.webp` and the content is Fig. 5.1, a diagram of blood vessels at the skin; 0610_s24_41_q2_b points at `..._table_2_1.webp` and the content is Fig. 2.2, a skin cross-section. Renaming costs a URL change and buys a word. Note it, do not fix it.

#### Swaps versus re-crops versus repairs

8. **A duplicate with more images is only better if its images are the ones the printed question needs.** A fatter duplicate is often just a different figure from another sub-part.

9. **Same figure, cleaner copy is a re-crop, not a swap.** It is not a content change and must not be counted with swaps.

10. **A live row showing a figure from a different question is a repair**, and it outranks any re-crop. Example: 0610_s18_41_q1_c was published pointing at q1(a)'s Fig. 1.1 enzyme diagram while its own stem asks the student to complete Table 1.1 from Fig. 1.2, the human alimentary canal. Fixed 2026-12-17 by cropping Fig. 1.2 and repointing the row.

#### Marks

11. **Two answer lines do not imply two marks.** Read the bracket printed at the end of the part.
    Example: 0610_w24_43_q2_aiii prints two lines and [1], and the published scheme pays 1 for "amino acids and sucrose". max_marks = 1 is correct.

12. **More stored answer points than marks is a flag, not a defect.** A stored list that transcribes the printed acceptable answers carries alternatives for one mark, and dividing by it is harmless. The defect is only when the printed scheme lists the entries as separate required cells. Read the scheme before counting it as one.
