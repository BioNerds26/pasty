// src/lib/bankAuthoring.js
//
// Turning what an author pastes into the row a bank-selection question needs.
//
// The author has the paper in front of them. They paste the printed list once, one item per line,
// and the app does the keys, the chip labels and the shape of the options object. Typing JSON by
// hand is how a bank ends up with a duplicate key or a missing item.
//
// Two paste shapes are accepted:
//
//   A | Fe3+ + 3OH– → Fe(OH)3          a letter the paper already prints
//   H+ + OH– → H2O                     a bare line, keyed A, B, C ... in order
//
// A name bank (a list of gases) and a symbol bank (Li Be B C ...) are the same paste; only the chip
// label differs, and that is `keyLabel`.

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export function parseBankPaste(text, { keyLabel = "letter" } = {}) {
  const lines = String(text ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const items = [];
  for (const line of lines) {
    const withKey = /^([A-Z]|\d{1,2})\s*[|:\-–]\s*(.+)$/.exec(line);
    if (withKey) {
      items.push({ key: withKey[1], text: withKey[2].trim(), label: withKey[2].trim() });
      continue;
    }
    items.push({ key: "", text: line, label: line });
  }

  // A line that already carries its own letter keeps it; everything else is numbered in order,
  // letters for a letter bank and numbers otherwise, so a chip never shows a key the paper does not
  // print.
  const taken = new Set(items.map((item) => item.key).filter(Boolean));
  let nextLetter = 0;
  let nextNumber = 1;
  return items.map((item) => {
    if (item.key) return item;
    if (keyLabel === "letter") {
      while (taken.has(LETTERS[nextLetter])) nextLetter += 1;
      const key = LETTERS[nextLetter] ?? "";
      taken.add(key);
      nextLetter += 1;
      return { ...item, key };
    }
    while (taken.has(String(nextNumber))) nextNumber += 1;
    const key = String(nextNumber);
    taken.add(key);
    nextNumber += 1;
    return { ...item, key };
  });
}

export function buildBankSelectionOptions({
  header = "",
  items = [],
  keyLabel = "letter",
  allowReuse = true,
} = {}) {
  return {
    type: "bank_selection",
    keyLabel,
    bankHeader: String(header ?? "").trim(),
    bank: items.map((item) => ({
      key: String(item.key ?? "").trim(),
      text: String(item.text ?? "").trim(),
      ...(keyLabel === "letter" ? {} : { label: String(item.label ?? item.text ?? "").trim() }),
    })),
    allowReuse: Boolean(allowReuse),
    shuffle: false,
  };
}

// What an author sees before saving: the options object plus the problems the card would hit.
export function reviewBankDraft({ header, paste, keyLabel, allowReuse, correctKey }) {
  const items = parseBankPaste(paste, { keyLabel });
  const options = buildBankSelectionOptions({ header, items, keyLabel, allowReuse });
  const problems = [];

  if (items.length < 2) problems.push("The bank needs at least two items.");
  const keys = items.map((item) => item.key);
  if (new Set(keys).size !== keys.length) problems.push("Two items share the same key.");
  if (keys.some((key) => !key)) problems.push("An item could not be given a key.");
  if (items.some((item) => !item.text)) problems.push("An item has no text.");

  const accepted = Array.isArray(correctKey)
    ? correctKey.map((key) => String(key).trim()).filter(Boolean)
    : [String(correctKey ?? "").trim()].filter(Boolean);
  if (!accepted.length) problems.push("Pick the key this part accepts.");
  for (const key of accepted) {
    if (!keys.includes(key)) problems.push(`The accepted key "${key}" is not in the bank.`);
  }

  return { items, options, accepted, problems, ok: problems.length === 0 };
}
