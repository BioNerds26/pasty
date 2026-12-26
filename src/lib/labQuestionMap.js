// src/lib/labQuestionMap.js
//
// Which lab teaches which published Paper 6 question. Pure on purpose (no React, no Supabase), so the
// map can be tested without a browser.
//
// Why a file and not a column: the questions table has no lab field, and adding one is a schema change
// that belongs to whoever owns the database. This map makes the link real in the product today, from
// code, and it can be moved into the table later without touching anything that reads it.
//
// The map was built by reading all 442 published Paper 6 question pages on the site and putting each one
// with the lab whose apparatus and method its stem describes. Word-matching first, then a read by eye of
// every lab's sample; two false positives were taken out by hand. It is a first pass, not a line-by-line
// review of 442 questions, and `docs/paper6-lab-map.md` says the same thing.
//
// A sample of ten links was then opened one by one. All ten went to the right lab, and the pass found a
// class of error the word-matching could not see: questions that mention an enzyme in passing ("proteins
// are used to make enzymes", "catalase is a protein, state the test for protein") are food-test questions,
// and ten of them had landed on the enzyme lab. They are food tests now.
//
// Two more batches were read line by line. All 17 enzyme links: one was wrong (a starch suspension used as
// an indicator in a vitamin C investigation) and moved. Ten food tests: none moved, though 32 of them
// centre on vitamin C, which the lab does not teach; they stay because the reagent is iodine, the one the
// lab teaches, and no student leaves them with the wrong reagent in his head. Ten osmosis links: none
// moved.
//
// The vitamin C questions were then checked against their mark schemes rather than their stems. Only 4 of
// the 37 mention DCPIP anywhere; the rest test vitamin C with iodine drops, which is the reagent the lab
// teaches. Three of those four have DCPIP in the answer itself, so they are out: a student cannot find
// DCPIP on this bench. The fourth (protein and vitamin C in seaweed) asks for Biuret as well, and it is out
// too, because half the marks are for a reagent the lab does not have.
//
// The rest of the map was then screened the same way: every link's mark scheme read for the reagent or the
// concept it asks for. 31 came back flagged. All 31 were read by eye. Five of them are sub-parts of enzyme
// investigations whose own answer is a food test, and they stay with their investigation. One more was a
// vitamin C plan whose answer says "add DCPIP", and it is out.

export const LAB_OF_CODE = {
  // Enzyme and temperature: 26 questions
  "0610_m16_62_q1_i": "enzyme_lab",
  "0610_m26_62_q1_b": "enzyme_lab",
  "0610_w22_61_q1_aii": "food_tests_lab",
  "0610_s17_61_q1_aii": "food_tests_lab",
  "0610_s17_61_q1_aiii": "food_tests_lab",
  "0610_s17_61_q1_aiv": "food_tests_lab",
  "0610_s17_61_q1_av": "food_tests_lab",
  "0610_s17_61_q1_avi": "food_tests_lab",
  "0610_s17_61_q1_bi": "food_tests_lab",
  "0610_s17_61_q1_bii": "food_tests_lab",
  "0610_s19_63_q1_ci": "enzyme_lab",
  "0610_s19_63_q1_cii": "enzyme_lab",
  "0610_s19_63_q1_ciii": "enzyme_lab",
  "0610_s19_63_q1_civ": "enzyme_lab",
  "0610_s19_63_q1_cvi": "enzyme_lab",
  "0610_s19_63_q1_cvii": "enzyme_lab",
  "0610_s20_62_q1_bi": "food_tests_lab",
  "0610_s21_62_q1_d": "food_tests_lab",
  "0610_w16_63_q1_i": "enzyme_lab",
  "0610_w17_62_q1_aiii": "enzyme_lab",
  "0610_w18_63_q1_e": "enzyme_lab",
  "0610_w19_62_q1_c": "enzyme_lab",
  "0610_w19_62_q1_dii": "enzyme_lab",
  "0610_w19_62_q1_e": "enzyme_lab",
  "0610_w19_62_q1_f": "enzyme_lab",
  "0610_w19_62_q1_g": "enzyme_lab",
  "0610_w25_61_q3_b": "food_tests_lab",
  // Food tests: 135 questions
  "0610_m17_62_q2_di": "food_tests_lab",
  "0610_m17_62_q2_dii": "food_tests_lab",
  "0610_s25_62_q1_b": "food_tests_lab",
  "0610_m17_62_q2_diii": "food_tests_lab",
  "0610_m20_62_q2_d": "food_tests_lab",
  "0610_m21_62_q1_c": "food_tests_lab",
  "0610_m21_62_q1_e": "food_tests_lab",
  "0610_m22_62_q1_d": "food_tests_lab",
  "0610_m23_62_q2_ai": "food_tests_lab",
  "0610_m23_62_q2_aii": "food_tests_lab",
  "0610_m23_62_q2_aiii": "food_tests_lab",
  "0610_m24_62_q1_biii": "food_tests_lab",
  "0610_m25_62_q1_aii": "food_tests_lab",
  "0610_m25_62_q1_c": "food_tests_lab",
  "0610_m26_62_q2_bi": "food_tests_lab",
  "0610_s16_62_q1_ai": "food_tests_lab",
  "0610_s16_62_q1_aii": "food_tests_lab",
  "0610_s16_62_q1_b": "food_tests_lab",
  "0610_s16_62_q1_ci": "food_tests_lab",
  "0610_s16_62_q1_cii": "food_tests_lab",
  "0610_s16_62_q1_d": "food_tests_lab",
  "0610_s16_62_q1_ei": "food_tests_lab",
  "0610_s16_62_q1_eii": "food_tests_lab",
  "0610_s16_62_q1_f": "food_tests_lab",
  "0610_s17_63_q1_a": "food_tests_lab",
  "0610_s17_63_q1_b": "food_tests_lab",
  "0610_s17_63_q1_d": "food_tests_lab",
  "0610_s17_63_q1_eii": "food_tests_lab",
  "0610_s17_63_q1_eiii": "food_tests_lab",
  "0610_s18_61_q1_f": "food_tests_lab",
  "0610_s18_61_q1_g": "food_tests_lab",
  "0610_s18_62_q1_di": "food_tests_lab",
  "0610_s18_62_q1_dii": "food_tests_lab",
  "0610_s19_63_q1_a": "food_tests_lab",
  "0610_s19_63_q1_bi": "food_tests_lab",
  "0610_s19_63_q1_bii": "food_tests_lab",
  "0610_s20_61_q1_ci": "food_tests_lab",
  "0610_s20_61_q1_cii": "food_tests_lab",
  "0610_s20_62_q1_aii": "food_tests_lab",
  "0610_s21_61_q1_ci": "food_tests_lab",
  "0610_s21_62_q2_d": "food_tests_lab",
  "0610_s21_63_q1_c": "food_tests_lab",
  "0610_s22_61_q1_b": "food_tests_lab",
  "0610_s22_62_q2_d": "food_tests_lab",
  "0610_s22_63_q2_biii": "food_tests_lab",
  "0610_s23_61_q1_c": "food_tests_lab",
  "0610_s23_62_q2_c": "food_tests_lab",
  "0610_s23_63_q1_ai": "food_tests_lab",
  "0610_s23_63_q1_aii": "food_tests_lab",
  "0610_s23_63_q1_aiii": "food_tests_lab",
  "0610_s23_63_q1_bii": "food_tests_lab",
  "0610_s23_63_q1_biii": "food_tests_lab",
  "0610_s24_61_q3_bi": "food_tests_lab",
  "0610_s24_61_q3_bii": "food_tests_lab",
  "0610_s24_62_q2_b": "food_tests_lab",
  "0610_s25_63_q1_ci": "food_tests_lab",
  "0610_s25_63_q2_c": "food_tests_lab",
  "0610_s26_61_q3_aii": "food_tests_lab",
  "0610_s26_61_q3_c": "food_tests_lab",
  "0610_s26_62_q1_ai": "food_tests_lab",
  "0610_s26_62_q1_aii": "food_tests_lab",
  "0610_s26_62_q1_aiii": "food_tests_lab",
  "0610_s26_62_q1_aiv": "food_tests_lab",
  "0610_s26_62_q1_av": "food_tests_lab",
  "0610_s26_62_q1_avi": "food_tests_lab",
  "0610_s26_62_q1_avii": "food_tests_lab",
  "0610_s26_62_q1_bi": "food_tests_lab",
  "0610_s26_62_q1_bii": "food_tests_lab",
  "0610_s26_62_q1_biii": "food_tests_lab",
  "0610_s26_62_q1_biv": "food_tests_lab",
  "0610_s26_63_q1_b": "food_tests_lab",
  "0610_s26_63_q2_bii": "food_tests_lab",
  "0610_w16_62_q1_ci": "food_tests_lab",
  "0610_w16_62_q1_cii": "food_tests_lab",
  "0610_w17_63_q1_ai": "food_tests_lab",
  "0610_w17_63_q1_aii": "food_tests_lab",
  "0610_w17_63_q1_aiii": "food_tests_lab",
  "0610_w17_63_q1_aiv": "food_tests_lab",
  "0610_w17_63_q1_av": "food_tests_lab",
  "0610_w17_63_q1_avi": "food_tests_lab",
  "0610_w17_63_q1_b": "food_tests_lab",
  "0610_w17_63_q1_c": "food_tests_lab",
  "0610_w17_63_q1_d": "food_tests_lab",
  "0610_w17_63_q1_f": "food_tests_lab",
  "0610_w18_61_q1_bi": "food_tests_lab",
  "0610_w18_61_q1_bii": "food_tests_lab",
  "0610_w18_61_q1_ci": "food_tests_lab",
  "0610_w18_61_q1_cii": "food_tests_lab",
  "0610_w18_61_q1_ciii": "food_tests_lab",
  "0610_w18_61_q1_d": "food_tests_lab",
  "0610_w18_62_q1_h": "food_tests_lab",
  "0610_w18_62_q2_ei": "food_tests_lab",
  "0610_w18_62_q2_eii": "food_tests_lab",
  "0610_w19_61_q1_d": "food_tests_lab",
  "0610_w19_62_q1_a": "food_tests_lab",
  "0610_w19_62_q1_b": "food_tests_lab",
  "0610_w19_62_q1_di": "food_tests_lab",
  "0610_w19_63_q2_di": "food_tests_lab",
  "0610_w19_63_q2_dii": "food_tests_lab",
  "0610_w20_61_q1_c": "food_tests_lab",
  "0610_w20_62_q1_c": "food_tests_lab",
  "0610_w20_63_q1_avi": "food_tests_lab",
  "0610_w21_61_q1_ai": "food_tests_lab",
  "0610_w21_61_q1_aii": "food_tests_lab",
  "0610_w21_61_q1_aiii": "food_tests_lab",
  "0610_w21_61_q1_aiv": "food_tests_lab",
  "0610_w21_61_q1_c": "food_tests_lab",
  "0610_w21_62_q2_biv": "food_tests_lab",
  "0610_w21_63_q1_ci": "food_tests_lab",
  "0610_w21_63_q1_cii": "food_tests_lab",
  "0610_w22_61_q1_ai": "food_tests_lab",
  "0610_w22_61_q1_aiii": "food_tests_lab",
  "0610_w22_61_q1_aiv": "food_tests_lab",
  "0610_w22_61_q1_avi": "food_tests_lab",
  "0610_w22_61_q1_bi": "food_tests_lab",
  "0610_w22_61_q1_biii": "food_tests_lab",
  "0610_w22_61_q1_biv": "food_tests_lab",
  "0610_w22_61_q1_bv": "food_tests_lab",
  "0610_w22_62_q2_c": "food_tests_lab",
  "0610_w23_61_q2_ei": "food_tests_lab",
  "0610_w23_61_q2_eii": "food_tests_lab",
  "0610_w23_62_q2_b": "food_tests_lab",
  "0610_w23_63_q1_bi": "food_tests_lab",
  "0610_w23_63_q1_bii": "food_tests_lab",
  "0610_w24_61_q1_c": "food_tests_lab",
  "0610_w24_61_q3_e": "food_tests_lab",
  "0610_w24_62_q1_ei": "food_tests_lab",
  "0610_w24_62_q1_eii": "food_tests_lab",
  "0610_w24_63_q1_aix": "food_tests_lab",
  "0610_w25_62_q1_di": "food_tests_lab",
  "0610_w25_62_q1_dii": "food_tests_lab",
  "0610_w25_63_q1_h": "food_tests_lab",
  // Osmosis and sucrose: 39 questions
  "0610_m21_62_q1_ai": "osmosis_lab",
  "0610_m21_62_q1_aii": "osmosis_lab",
  "0610_m21_62_q1_aiii": "osmosis_lab",
  "0610_m21_62_q1_aiv": "osmosis_lab",
  "0610_m21_62_q1_av": "osmosis_lab",
  "0610_m21_62_q1_avi": "osmosis_lab",
  "0610_m21_62_q1_b": "osmosis_lab",
  "0610_m21_62_q1_di": "osmosis_lab",
  "0610_m21_62_q1_diii": "osmosis_lab",
  "0610_m21_62_q1_div": "osmosis_lab",
  "0610_m21_62_q1_dv": "osmosis_lab",
  "0610_m24_62_q2_b": "osmosis_lab",
  "0610_s20_62_q2_aii": "osmosis_lab",
  "0610_s20_62_q2_bi": "osmosis_lab",
  "0610_s20_62_q2_bii": "osmosis_lab",
  "0610_s21_61_q1_aiii": "osmosis_lab",
  "0610_s21_61_q1_b": "osmosis_lab",
  "0610_s22_62_q1_b": "osmosis_lab",
  "0610_s22_63_q1_aiv": "osmosis_lab",
  "0610_s22_63_q1_ci": "osmosis_lab",
  "0610_s22_63_q1_cii": "osmosis_lab",
  "0610_s22_63_q1_ciii": "osmosis_lab",
  "0610_s22_63_q1_cv": "osmosis_lab",
  "0610_s23_61_q2_bi": "osmosis_lab",
  "0610_s23_61_q2_bvi": "osmosis_lab",
  "0610_s25_61_q1_b": "osmosis_lab",
  "0610_s25_62_q1_av": "osmosis_lab",
  "0610_s26_63_q1_ai": "osmosis_lab",
  "0610_s26_63_q1_aii": "osmosis_lab",
  "0610_s26_63_q1_aiii": "osmosis_lab",
  "0610_s26_63_q1_aiv": "osmosis_lab",
  "0610_s26_63_q1_av": "osmosis_lab",
  "0610_s26_63_q1_avi": "osmosis_lab",
  "0610_s26_63_q1_avii": "osmosis_lab",
  "0610_s26_63_q1_aviii": "osmosis_lab",
  "0610_w21_63_q1_d": "osmosis_lab",
  "0610_w24_61_q1_aiii": "osmosis_lab",
  "0610_w24_61_q1_bii": "osmosis_lab",
  "0610_w24_61_q1_biii": "osmosis_lab",
};

export const LAB_BY_KEY = {
  enzyme_lab: { key: "enzyme_lab", title: "Enzyme and temperature", path: "/experiments/enzyme-temperature" },
  food_tests_lab: { key: "food_tests_lab", title: "Food tests", path: "/experiments/food-tests" },
  osmosis_lab: { key: "osmosis_lab", title: "Osmosis and sucrose", path: "/experiments/osmosis" },
};

export function labForCode(code) {
  if (!code) return null;
  const key = LAB_OF_CODE[String(code)];
  return key ? LAB_BY_KEY[key] ?? null : null;
}

export function codesForLab(key) {
  return Object.entries(LAB_OF_CODE)
    .filter(([, value]) => value === key)
    .map(([code]) => code)
    .sort();
}

export function labCounts() {
  const counts = {};
  for (const key of Object.keys(LAB_BY_KEY)) counts[key] = 0;
  for (const key of Object.values(LAB_OF_CODE)) counts[key] = (counts[key] ?? 0) + 1;
  return counts;
}
