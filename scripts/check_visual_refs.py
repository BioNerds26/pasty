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
