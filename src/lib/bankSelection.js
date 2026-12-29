// src/lib/bankSelection.js
//
// "bank_selection": one printed list of items (equations A to J, a list of gases, the symbols of
// Period 2) and a run of one-mark parts that each pick one item from it.
//
// The paper prints the list once and asks "Give the letter / the name / the symbol ..." for each
// part. On screen the list is drawn once above the group and every part carries a row of chips
// built from the same list, so a ten-item bank is not repeated ten times down a phone.
//
// Grading is the mcq rule and nothing else: the chosen key is compared with the keys the mark
// scheme accepts. A part whose paper accepts more than one item lists them all in `accepted`, so a
// student who picks the other correct item is not marked wrong.
//
// options:
// {
//   "type": "bank_selection",
//   "keyLabel": "letter" | "name" | "symbol" | "number",  // what a chip shows, and what the
//                                                          // student picks. A printed list is
//                                                          // numbered, so the pick is the number.
//   "bankHeader": "Some symbol equations and word equations, A to J, are shown.",
//   "bank": [{ "key": "A", "text": "Fe3+ + 3OH– → Fe(OH)3" }, ...],
//   "allowReuse": true,        // "Each ... may be used once, more than once or not at all"
//   "shuffle": false,          // a letter bank must never be reordered: A means A
//   "accepted": ["C"]          // optional; defaults to the row's correct_option
// }

// "number" is the commonest one in the printed papers: a numbered list (1 to 10) where the
// answer is the number of the item. It is not the same as "name": the chip shows the number the
// paper prints, and the name stays in the list above it.
export const BANK_KEY_LABELS = ["letter", "name", "symbol", "number"];

function parse(raw) {
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }
  return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
}

export function normalizeBankSelection(rawOptions) {
  const parsed = parse(rawOptions);

  const bank = Array.isArray(parsed?.bank)
    ? parsed.bank
        .map((item, index) => {
          const key = String(item?.key ?? "").trim() || String.fromCharCode(65 + index);
          const text = String(item?.text ?? "").trim();
          const label = String(item?.label ?? "").trim() || text;
          return { key, text, label, image: item?.image ?? null };
        })
        .filter((item) => item.key && (item.text || item.image))
    : [];

  const keyLabel = BANK_KEY_LABELS.includes(parsed?.keyLabel) ? parsed.keyLabel : "letter";

  return {
    bank,
    keyLabel,
    bankHeader: String(parsed?.bankHeader ?? "").trim(),
    allowReuse: parsed?.allowReuse === undefined ? true : Boolean(parsed.allowReuse),
    shuffle: Boolean(parsed?.shuffle),
    accepted: Array.isArray(parsed?.accepted)
      ? parsed.accepted.map((k) => String(k ?? "").trim()).filter(Boolean)
      : [],
  };
}

// The keys this row accepts, in one place, so the grader and the review screen cannot disagree.
export function acceptedKeys(question) {
  const { accepted } = normalizeBankSelection(question?.options);
  if (accepted.length) return accepted;
  const single = String(question?.correct_option ?? "").trim();
  return single ? [single] : [];
}

// -> { score, maxMarks, isCorrect, selected, accepted, resolved }
// `resolved` is the bank item the student picked, so the review screen can print the equation or
// the gas name next to the right answer instead of a bare letter.
export function gradeBankSelection(question, selectedKey) {
  const { bank } = normalizeBankSelection(question?.options);
  const maxMarks = Number(question?.max_marks) || 1;
  const accepted = acceptedKeys(question);
  const selected = String(selectedKey ?? "").trim();
  const isCorrect = Boolean(selected) && accepted.includes(selected);

  return {
    score: isCorrect ? maxMarks : 0,
    maxMarks,
    isCorrect,
    selected,
    accepted,
    resolved: bank.find((item) => item.key === selected) ?? null,
  };
}

// Checked before a row is saved, so a bank question can never reach a student unanswerable.
export function validateBankSelection(options, { maxMarks = 0 } = {}) {
  const { bank, keyLabel } = normalizeBankSelection(options);
  if (Number(maxMarks) > 1) {
    return {
      ok: false,
      error:
        "A bank-selection part is one mark on the paper. A part worth more than one mark is a written answer.",
    };
  }
  if (bank.length < 2) {
    return { ok: false, error: "The bank needs at least two items." };
  }
  const keys = bank.map((item) => item.key);
  if (new Set(keys).size !== keys.length) {
    return { ok: false, error: "Two bank items share the same key." };
  }
  if (keyLabel === "letter" && !keys.every((key) => /^[A-Z]$/.test(key))) {
    return { ok: false, error: "A letter bank needs single capital letters as keys." };
  }
  if (keyLabel === "number" && !keys.every((key) => /^\d{1,2}$/.test(key))) {
    return { ok: false, error: "A numbered bank needs the printed numbers as keys." };
  }
  return { ok: true };
}

// The chip text: a letter bank shows "A", a name bank shows the short name, a symbol bank the
// symbol. The full item text stays in the bank list above.
export function chipLabel(item, keyLabel) {
  if (!item) return "";
  if (keyLabel === "letter" || keyLabel === "number") return item.key;
  return item.label || item.text;
}

// A bank item is printed chemistry: "Fe3+ + 3OH– → Fe(OH)3", "C12H26 → C8H18 + C4H8". On the paper
// the counts sit below the line and the charge above it, and a student reads H2O as one thing, not
// as H, 2, O. Splitting the string here keeps that decision testable instead of hiding it in JSX.
//
//   digits after a letter or a bracket  -> subscript   H2O, C12H26, Fe(OH)3
//   a charge after a letter or bracket  -> superscript Fe3+, 3OH–, Cl–
//   a leading coefficient               -> plain       2H2O, 6CO2
export function splitChemText(input) {
  const s = String(input ?? "");
  const out = [];
  const push = (t, v) => {
    if (!v) return;
    const last = out[out.length - 1];
    if (last && last.t === t) last.v += v;
    else out.push({ t, v });
  };
  const afterAtom = (i) => i > 0 && /[A-Za-z)\]]/.test(s[i - 1]);
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    const charge = /^(\d*)([+\-\u2013])/.exec(s.slice(i));
    if (charge && afterAtom(i)) {
      push("sup", charge[1] + charge[2]);
      i += charge[0].length;
      continue;
    }
    if (/[0-9]/.test(ch) && afterAtom(i)) {
      let j = i;
      while (j < s.length && /[0-9]/.test(s[j])) j += 1;
      push("sub", s.slice(i, j));
      i = j;
      continue;
    }
    push("text", ch);
    i += 1;
  }
  return out;
}
