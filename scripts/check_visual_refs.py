# RULE: a part keeps every figure its printed question names, and every figure it names must be
# carried by an image on that row or on another row of its group; a part that has lost the printed
# figure sentence, or that names a figure its group does not carry, is refused before it is written.
"""Publish-time check: a stem that names a figure must ship with that figure.

RULE (one sentence): if a row's stem or shared_stem names a figure
("Fig. 4.1", "Figure 6.1"), the row's group must carry at least one image,
and a stem that points at a visual without naming it ("the diagram",
"this food web", "the graph") is flagged for a human read before publishing.

Two severities:
  block  dangling_figure_ref  names a figure, no row in the group carries one
  flag   unnamed_visual       deictic reference to a visual, nothing named
Tables are out of scope: a table printed as text is carried in the row itself
(format 'complete_table'), not as an image.

Used two ways, same predicate:
  1. pre-insert gate in the row writer (call check_row before the insert)
  2. read-only audit over published rows (see audit.py)
The SQL form of the same predicate is visual_ref_gate_phase1.sql.
"""
import re

FIG_RE = re.compile(r"\b(?:fig(?:ure)?\.?\s*\d+\.\d+|plate\s*\d+\.\d+)\b", re.I)
DEICTIC_RE = re.compile(
    r"\b(?:the|this|these|those)\s+"
    r"(?:diagram|figure|graph|chart|food web|micrograph|photomicrograph|"
    r"drawing|map|image|photograph|apparatus shown)s?\b",
    re.I,
)


LABEL_RE = re.compile(
    r"\b(?:labelled|labeled|letter)\b"
    r"|\b(?:structure|part|cell|region|gas|gases|vessel|tube|stage|process|organ|layer)s?\s+[A-Z]\b"
    r"|\b[A-Z]\s*,\s*[A-Z]\b",
    re.I,
)


def needs_label(row_stem):
    """True when the part points at something named inside the figure or table."""
    return bool(LABEL_RE.search(row_stem or ""))


def figure_refs(*texts):
    """Figure names mentioned in any of the given texts, normalised: {'fig4.1'}."""
    out = set()
    for t in texts:
        if not t:
            continue
        for m in FIG_RE.finditer(t):
            ref = re.sub(r"\s+", "", m.group(0).lower())
            out.add(ref.replace("figure", "fig").replace("fig.", "fig"))
    return out

# --- shared_stem ownership ---------------------------------------------------------------
#
# RULE: a shared_stem belongs to one question. Every row that carries it has that question's
# number, and any numbered table or figure it names is that question's table or figure.
#
# phase_2b_split (run 2026-12-12, 05:27) assigned the paper-level stem by position in the split
# output rather than by question, so 22 rows across six papers carried another question's stem
# and 6 carried a fragment. That importer is not in this repo, is not in any repo, and nothing
# writes shared_stem here, so there is nothing to correct at source: the guard goes at the door,
# where check_row already sits, and refuses the row before it is written. A positional index is
# only correct while the input order is correct, and the whole failure is that it was not.

NUMBERED_RE = re.compile(r"\b(fig(?:ure)?\.?|table)\s*(\d+)\s*[.\-]\s*\d+\b", re.I)


def paper_code(row):
    """The paper a row belongs to: '0610_s26_43' for 0610_s26_43_q1_ai."""
    code = str(row.get("code") or row.get("source_code") or "")
    m = re.match(r"^(.*?)_q\d+", code, re.I)
    return m.group(1) if m else ""


def question_number(row):
    """The question a row belongs to, as a string: '1' for 0610_s26_43_q1_ai.

    Explicit fields win when a caller has them. None when the row carries no
    question number at all, and a row with none is not judged: this guard must
    never fire on missing data.
    """
    for key in ("question_number", "qnum", "question"):
        v = row.get(key)
        if v not in (None, ""):
            m = re.search(r"\d+", str(v))
            if m:
                return m.group(0)
    for key in ("code", "source_code", "id"):
        m = re.search(r"_q(\d+)", str(row.get(key) or ""), re.I)
        if m:
            return m.group(1)
    return None


def numbered_visuals(*texts):
    """Every numbered figure or table named: [('table', '2', 'Table 2.1')]."""
    out = []
    for t in texts:
        for m in NUMBERED_RE.finditer(t or ""):
            kind = "fig" if m.group(1).lower().startswith("fig") else "table"
            out.append((kind, m.group(2), m.group(0)))
    return out


def _stem_key(text):
    return " ".join((text or "").split()).lower()


# A fragment is the other half of the same failure: the row keeps a piece of its own stem with the
# front cut off, so the sentence it opens with has no subject. "That identifies a structure that
# contains a haploid nucleus." is the shape: it reads as the second half of a sentence a student
# never sees. The two examples below are the only ones recovered verbatim; the rest of the six
# rows are logged by code only.
CONTINUATION_OPENERS = ("that", "which", "who", "whose")


def fragment_shared_stem(row, paper_rows=None):
    """Return a list of (severity, code, message) when a shared stem is cut short.

    A shared stem is the opening of a question, so it starts with a capital, names the thing the
    question is about, and finishes its thought. Four signals, weakest last:
      - the first character is lower case, which no stem does on purpose (block);
      - it opens with a word that needs a sentence before it: that, which, who, whose (flag);
      - it runs past twenty characters and stops with no full stop, question mark or colon (flag);
      - it is less than half the length of this paper's median shared stem, when the paper has at
        least four of them and that median is at least 80 characters (flag).

    Everything except the lower-case start is a flag rather than a block, because "That enzyme
    works best at 37 C" and "Photosynthesis is limited by light intensity" are both legitimate
    openings, and a short stem in a paper of long ones is a read, not a refusal. Six rows in
    0610_s20_42 (q6_ai to q6_bii) shipped cut short in the same 12 December pass that misassigned
    22 shared stems, so both failure modes belong to this guard.
    """
    shared = (row.get("shared_stem") or "").strip()
    if not shared:
        return []
    first = shared.split()[0]
    if first[:1].islower():
        return [(
            "block", "fragment_shared_stem",
            "the shared stem starts mid-sentence: %r" % shared[:70],
        )]
    if re.sub(r"[^a-z]", "", first.lower()) in CONTINUATION_OPENERS:
        return [(
            "flag", "fragment_shared_stem",
            "the shared stem opens with %r, which continues a sentence that is not there: %r"
            % (first, shared[:70]),
        )]
    if len(shared) > 20 and not re.search(r"[.?!:]\s*$", shared):
        return [(
            "flag", "fragment_shared_stem",
            "the shared stem stops mid-thought with no full stop: %r" % shared[-70:],
        )]
    lengths = sorted(
        len((o.get("shared_stem") or "").strip())
        for o in (paper_rows or [])
        if (o.get("shared_stem") or "").strip()
    )
    if len(lengths) >= 4:
        median = lengths[len(lengths) // 2]
        if median >= 80 and len(shared) * 2 < median:
            return [(
                "flag", "fragment_shared_stem",
                "the shared stem is %d characters where this paper's median is %d: %r"
                % (len(shared), median, shared),
            )]
    return []


def wrong_shared_stem(row, paper_rows=None):
    """Return a list of (severity, code, message) when a row's shared_stem is another question's.

    RULE (one sentence): a row's shared stem must not come from a question with a
    different number in the same paper.

    row: dict with code (or question_number) and shared_stem.
    paper_rows: every row of the same paper, this one included. Omit and the row
    is judged on the numbered references inside its own shared stem alone.

    Two signals, both pure functions of the rows, neither needing the importer:
      - the shared stem names a numbered table or figure whose number is not the
        row's question number ("Figure 3.1" on a q4 row);
      - the same shared stem is carried by rows of two different question numbers
        in the same paper, which is what a stem smeared across question groups
        looks like.
    Three row shapes are out of reach here and need the printed paper instead,
    which is check_row's printed_refs path:
      - a single row whose stem is another question's text and which names no
        number: 0610_s24_43_q4_bii was exactly that;
      - a group where every contaminated row carries the same question number, so
        there is no second number to compare against;
      - a stem with no number in it smeared onto one question only, which looks
        from the data exactly like a question that has its own stem.
    """
    shared = row.get("shared_stem") or ""
    if not shared.strip():
        return []
    out = list(fragment_shared_stem(row, paper_rows))
    own = question_number(row)
    if own is None:
        return out
    for kind, number, label in numbered_visuals(shared):
        if number != own:
            out.append((
                "block", "wrong_shared_stem",
                "the shared stem names %s, which belongs to question %s; this row is question %s"
                % (label, number, own),
            ))
            break
    key = _stem_key(shared)
    others = set()
    for other in paper_rows or []:
        if other is row:
            continue
        if _stem_key(other.get("shared_stem")) != key:
            continue
        n = question_number(other)
        if n is not None and n != own:
            others.add(n)
    if others:
        out.append((
            "block", "wrong_shared_stem",
            "the same shared stem is carried by question %s and question %s in %s"
            % (own, ", ".join(sorted(others)), paper_code(row) or "this paper"),
        ))
    return out


def check_row(row, group_images=None, printed_refs=None):
    """Return a list of (severity, code, message) for one row.

    row: dict with stem, shared_stem, stem_image_urls, group_id.
    group_images: {group_id: images carried by the whole group}; a row with no
    group_id is judged on its own images. Omit to judge the row alone.
    printed_refs: the figure names the printed question makes, e.g. {"fig4.1"}.
    Pass it wherever the writer has the printed paper in hand: it is what catches
    the dropped "Fig. X shows ..." sentence. Omit for a DB-only audit.
    """
    stem = row.get("stem") or ""
    shared = row.get("shared_stem") or ""
    own = len(row.get("stem_image_urls") or [])
    gid = row.get("group_id") or ""
    carried = own if not gid else (group_images or {}).get(gid, own)
    refs = figure_refs(stem, shared)
    out = []
    if printed_refs:
        lost = set(printed_refs) - refs
        if lost:
            out.append((
                "block", "lost_figure_sentence",
                "printed question names %s and the row's text names %s"
                % (", ".join(sorted(printed_refs)), ", ".join(sorted(refs)) or "nothing"),
            ))
    if refs and carried == 0:
        sev = "block" if needs_label(stem) else "flag"
        out.append((
            sev, "dangling_figure_ref",
            "names %s but no row in group %s carries an image"
            % (", ".join(sorted(refs)), gid or "(ungrouped)"),
        ))
    if not refs:
        m = DEICTIC_RE.search(stem)
        if m:
            out.append((
                "flag", "unnamed_visual",
                "points at a visual without naming it: %r" % m.group(0),
            ))
    return out
