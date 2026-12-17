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

Four conventions from the s26 clipping pass, the 41-row repair and the 68-row classification pass. Each entry names what broke, then the rule, then what it costs to skip it.

### 1. A crop ends at the last line of the question, decided by content, not by distance from the page edge

What broke: a fixed bottom band (drop everything within 45 px of the page foot) was not enough. `0610_w19_21_q10` and `0610_w19_13_q17` kept the printed line "© UCLES 2019  0610/21/O/N/19  Turn over" inside the crop, because on those pages the footer band is taller than 45 px. `0610_s25_11_q40` pulled in the whole copyright paragraph at the foot of the page, because that paragraph starts higher up than any fixed band.

Rule: a question ends at the last line that belongs to it. Anything from the first footer or copyright line downward is dropped, and the match is on the text, not the position: ©, UCLES, "Turn over", a paper code of the form 0610/11/M/J/25, "Permission to reproduce", "University of Cambridge", "Cambridge Assessment", "Local Examinations Syndicate". Once one of those lines is seen, everything below it on that page is out of the crop.

Cost of skipping it: a student sees exam-board furniture inside a question image, and the copyright paragraph in particular makes a 40-word MCQ look like a wall of legal text. There is no fixed distance that works for every footer style, and there will always be a next style.

### 2. A table's printed rules are part of the question; text extents are not the boundary

What broke: `0610_m22_12_q11` came out with the right-hand border of its table cut off. The crop's width was computed from the text extents only, and the table's vertical border rules were being filtered out as too small to matter, so the extent stopped at the last letter of "enzyme can be reused" and the table's right border fell outside the crop.

Rule: take the width from the printed rules as well as the text. Vertical rules (tall, thin) that overlap the question's band extend the crop's left and right extents; the guard then has nothing to flag.

Cost of skipping it: a table with a missing edge reads as a table that continues off the image, and a student cannot tell whether a column is absent or just cropped. The question looks finished, which is worse than looking broken.

### 3. A table crop includes its caption line and stops at the table's own last printed rule

What broke: `0610_s21_32_q7ci` came out with the page number "121" clipped inside the bottom edge. The table's bounding box was padded by 10 px on every side, and the page number sits just below the table's bottom rule inside that padding. Separately, crops that began at the table's top rule lost the "Table 7.2" caption above it.

Rule: start the crop at the caption line above the table (any line containing "Table" within 40 px of the table's top), and end it at the table's own last horizontal rule, plus a few pixels, not at a fixed pad below the box.

Cost of skipping it: the caption is what tells a student which table a stem refers to when a question has two, and a clipped page number or stray glyph inside the image is the kind of defect that survives every automated check and only shows up when a person looks.

### 4. When the "table" is a labelled diagram, a table-shaped crop cuts the labels

What broke: `0610_w19_61_q1_biii` is a chromatogram, not a table. The first crop, taken from the table-shaped bounding box, cut "the maximum distance moved by solvent S2 from the start line" in half and sliced the "drop of chlorophyll extract on the start line" label off at the bottom. The table finder had returned a four-cell box in the middle of the diagram and the crop followed it.

Rule: a figure is bounded by its labels, not by its box. Take the union of the figure's text labels and its drawn rules (plus the figure caption below it) and crop that.

Cost of skipping it: a figure that is present but unreadable is worse than a missing one, because it looks finished. The question it belongs to cannot be answered and nothing in the pipeline flags it.
