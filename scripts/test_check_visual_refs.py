# scripts/test_check_visual_refs.py
# python3 scripts/test_check_visual_refs.py      (also run by npm test through tests/wrongSharedStem.test.mjs)
#
# The 22 rows below are the ones phase_2b_split gave another question's shared stem on 12 December.
# They come from question_change_log, grouped by paper, with the stem that contaminated each group.
# Each group is one stem smeared across unrelated question groups in the same paper, not a set of
# separate accidents, so the guard is tested against the groups rather than the individual rows.

import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from check_visual_refs import question_number, paper_code, wrong_shared_stem  # noqa: E402

# The six fragment rows from the same pass. Only two of the six survive verbatim in the change log;
# the rest are logged by code only, so the shape is tested on the two and the codes are kept here so
# the list stays complete.
FRAGMENTS = ["0610_s20_42_q6_ai", "0610_s20_42_q6_aii", "0610_s20_42_q6_aiii",
             "0610_s20_42_q6_aiv", "0610_s20_42_q6_bi", "0610_s20_42_q6_bii"]
FRAGMENT_TEXTS = [
    "That identifies a structure that contains a haploid nucleus.",
    "that is a structure that is an example of a source for sucrose",
]

# paper: (the stem that contaminated it, the rows that carried it)
CONTAMINATED = {
    "0610_s26_43": (
        "Phytoplankton are microscopic algae that live near the surface of the sea.",
        ["0610_s26_43_q1_ai", "0610_s26_43_q1_bi", "0610_s26_43_q1_bii", "0610_s26_43_q1_biii",
         "0610_s26_43_q1_biv", "0610_s26_43_q1_bv", "0610_s26_43_q1_c", "0610_s26_43_q4_b"],
    ),
    "0610_m26_42": (
        "Figure 3.1 shows sections through three types of blood vessel.",
        ["0610_m26_42_q4_aiii", "0610_m26_42_q4_bii", "0610_m26_42_q5_aiv",
         "0610_m26_42_q6_aiii", "0610_m26_42_q6_av"],
    ),
    "0610_s25_43": (
        "Fig. 5.2 shows a fermenter used to grow bacteria on an industrial scale.",
        ["0610_s25_43_q1_a", "0610_s25_43_q4_ai", "0610_s25_43_q4_ci", "0610_s25_43_q4_cii"],
    ),
    "0610_m25_42": (
        "Fig. 1.1 is a drawing of some epithelial cells.",
        ["0610_m25_42_q2_aiii", "0610_m25_42_q3_aii", "0610_m25_42_q5_biii"],
    ),
    "0610_s24_43": (
        "Toads secrete substances from their skin that kill bacteria.",
        ["0610_s24_43_q4_bii"],
    ),
    "0610_w25_41": (
        "Fig. 1.1 is a key that can be used to identify bacteria.",
        ["0610_w25_41_q5_bii"],
    ),
}


def paper_rows(paper):
    stem, codes = CONTAMINATED[paper]
    return [{"code": c, "shared_stem": stem} for c in codes]


class SharedStemOwnership(unittest.TestCase):
    def test_every_contaminated_row_is_refused(self):
        missed = []
        for paper in CONTAMINATED:
            rows = paper_rows(paper)
            for row in rows:
                findings = wrong_shared_stem(row, rows)
                if not any(code == "wrong_shared_stem" for _, code, _ in findings):
                    missed.append(row["code"])
        # 0610_s24_43_q4_bii is the one shape this guard cannot see: a single row carrying another
        # question's text with no numbered table or figure in it and no second question to compare
        # against. Catching that needs the printed paper, which is what check_row's printed_refs is
        # for. Every other row in the fixture is caught.
        self.assertEqual(missed, ["0610_s24_43_q4_bii"])

    def test_a_row_is_told_which_question_the_stem_belongs_to(self):
        rows = paper_rows("0610_m26_42")
        row = [r for r in rows if r["code"] == "0610_m26_42_q5_aiv"][0]
        findings = wrong_shared_stem(row, rows)
        self.assertTrue(findings)
        self.assertTrue(all(sev == "block" for sev, _, _ in findings))
        joined = " ".join(msg for _, _, msg in findings)
        self.assertIn("Figure 3.1", joined)
        self.assertIn("question 3", joined)
        self.assertIn("question 5", joined)

    def test_a_stem_smeared_with_no_number_in_it_is_still_refused(self):
        rows = paper_rows("0610_s26_43")
        row = [r for r in rows if r["code"] == "0610_s26_43_q1_ai"][0]
        findings = wrong_shared_stem(row, rows)
        self.assertTrue(findings, "a stem smeared across q1 and q4 must be refused")
        self.assertIn("0610_s26_43", " ".join(msg for _, _, msg in findings))

    def test_the_parts_of_one_question_keep_their_own_stem(self):
        stem = "Table 2.1 shows the effect of pH on enzyme activity."
        rows = [{"code": c, "shared_stem": stem}
                for c in ("0610_s26_43_q2_ai", "0610_s26_43_q2_aii", "0610_s26_43_q2_b")]
        for row in rows:
            self.assertEqual(wrong_shared_stem(row, rows), [])

    def test_a_numbered_table_on_the_right_question_passes(self):
        row = {"code": "0610_s26_43_q2_ai", "shared_stem": "Table 2.1 shows the effect of pH on enzyme activity."}
        self.assertEqual(wrong_shared_stem(row, [row]), [])

    def test_a_numbered_table_on_the_wrong_question_is_refused(self):
        row = {"code": "0610_s26_43_q1_ai", "shared_stem": "Table 2.1 shows the effect of pH on enzyme activity."}
        findings = wrong_shared_stem(row, [row])
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0][:2], ("block", "wrong_shared_stem"))
        self.assertIn("Table 2.1", findings[0][2])

    def test_rows_without_a_shared_stem_are_not_judged(self):
        row = {"code": "0610_s26_43_q1_ai", "shared_stem": ""}
        self.assertEqual(wrong_shared_stem(row, [row]), [])
        self.assertEqual(wrong_shared_stem({"code": "0610_s26_43_q1_ai"}, [row]), [])

    def test_a_row_with_no_question_number_is_not_judged(self):
        row = {"code": "0610_s26_43_unknown", "shared_stem": "Fig. 9.9 shows a fermenter."}
        self.assertEqual(wrong_shared_stem(row, [row]), [])

    def test_a_cut_short_stem_is_refused(self):
        for text in FRAGMENT_TEXTS:
            for code in FRAGMENTS:
                findings = wrong_shared_stem({"code": code, "shared_stem": text}, [])
                self.assertTrue(
                    any(c == "fragment_shared_stem" for _, c, _ in findings),
                    "%s carried %r and was not refused" % (code, text),
                )

    def test_a_stem_that_stops_mid_thought_is_flagged(self):
        row = {"code": "0610_s20_42_q6_ai",
               "shared_stem": "A student investigated the effect of light intensity on photosynthesis in pondweed"}
        findings = wrong_shared_stem(row, [row])
        self.assertEqual([c for _, c, _ in findings], ["fragment_shared_stem"])

    def test_a_short_stem_that_ends_its_sentence_is_not_flagged(self):
        for code, text in (
            ("0610_s20_42_q6_ai", "Photosynthesis."),
            ("0610_s20_42_q2_ai", "Table 2.1 shows the effect of pH on enzyme activity."),
            ("0610_s20_42_q6_ai", "Fig. 6.1 is a drawing of some epithelial cells."),
        ):
            row = {"code": code, "shared_stem": text}
            self.assertEqual(wrong_shared_stem(row, [row]), [], "flagged %r" % text)

    def test_a_stem_far_shorter_than_its_paper_is_flagged(self):
        long_stem = ("A student investigated the effect of light intensity on the rate of "
                     "photosynthesis in pondweed and counted the bubbles released each minute.")
        rows = [{"code": "0610_s20_42_q%d_ai" % n, "shared_stem": long_stem} for n in (1, 2, 3, 4)]
        rows.append({"code": "0610_s20_42_q6_ai", "shared_stem": "The pondweed was green."})
        findings = wrong_shared_stem(rows[-1], rows)
        self.assertEqual([c for _, c, _ in findings], ["fragment_shared_stem"])

    def test_no_clean_row_in_any_of_the_28_papers_is_flagged(self):
        # The negative side: the same rows, each carrying the stem its own question printed. Nothing
        # in either signal may fire on these.
        codes = [c for _, cs in CONTAMINATED.values() for c in cs] + FRAGMENTS
        self.assertEqual(len(codes), 28)
        rows = [{"code": c, "shared_stem": "Table %s.1 shows the results of the experiment." % question_number({"code": c})}
                for c in codes]
        for row in rows:
            self.assertEqual(wrong_shared_stem(row, rows), [], "flagged a correct row: %s" % row["code"])

    def test_the_question_number_comes_from_the_code(self):
        self.assertEqual(question_number({"code": "0610_s26_43_q1_ai"}), "1")
        self.assertEqual(question_number({"code": "0610_m26_42_q6_av"}), "6")
        self.assertEqual(question_number({"question_number": 12}), "12")
        self.assertIsNone(question_number({"code": "0610_s26_43"}))
        self.assertEqual(paper_code({"code": "0610_s26_43_q1_ai"}), "0610_s26_43")


if __name__ == "__main__":
    unittest.main(verbosity=2)
