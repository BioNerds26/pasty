// src/lib/questionKind.js
//
// Which of the new rule-marked question kinds a row is, if any.
//
// QuestionCard asks this before it decides what to draw. A row that names one of these kinds but
// does not carry what the kind needs returns null, so the card falls back to the format it drew
// before: a student who opens a half-built question must see the old question, never a blank card
// and never a crash.
//
// The kind is read from `options.type`, with `options.mode` choosing which equation shape it is.
// `format` stays the column the database already knows; nothing here writes to it.

import { normalizeBankSelection } from "./bankSelection.js";
import { parseEquation } from "./equation.js";

export const BANK_SELECTION = "bank_selection";
export const EQUATION_BALANCE = "equation_balance";
export const EQUATION_COMPLETE = "equation_complete";
export const EQUATION_WRITE = "equation_write";

export const NEW_KINDS = [BANK_SELECTION, EQUATION_BALANCE, EQUATION_COMPLETE, EQUATION_WRITE];

function optionsOf(question) {
  const raw = question?.options;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) ?? {};
    } catch {
      return {};
    }
  }
  return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
}

// Everything the bank needs to be answerable: at least two items, and a key the grader accepts that
// is actually one of those items.
function bankIsUsable(question, options) {
  const { bank } = normalizeBankSelection(options);
  if (bank.length < 2) return false;
  const keys = new Set(bank.map((item) => item.key));
  const accepted = Array.isArray(options?.accepted) && options.accepted.length
    ? options.accepted.map((k) => String(k).trim())
    : [String(question?.correct_option ?? "").trim()];
  const real = accepted.filter(Boolean);
  if (!real.length) return false;
  return real.every((key) => keys.has(key));
}

// Everything an equation needs: an accepted form that parses. A balance question also needs its
// coefficient vectors to match the number of blanks the skeleton prints.
function equationIsUsable(question, options, mode) {
  const accepted = Array.isArray(options?.accepted) ? options.accepted : [];
  if (!accepted.length) return false;

  if (mode === "balance") {
    const skeleton = options?.skeleton ?? {};
    const blanks =
      (skeleton.left ?? []).filter((item) => item?.given !== true).length +
      (skeleton.right ?? []).filter((item) => item?.given !== true).length;
    if (!blanks) return false;
    return accepted.every((vector) => Array.isArray(vector) && vector.length === blanks);
  }

  if (mode === "complete") {
    const skeleton = options?.skeleton ?? {};
    const blanks =
      (skeleton.left ?? []).filter((item) => item?.given !== true).length +
      (skeleton.right ?? []).filter((item) => item?.given !== true).length;
    if (!blanks) return false;
  }

  return accepted.every((candidate) => typeof candidate === "string" && Boolean(parseEquation(candidate)));
}

export function resolveQuestionKind(question) {
  const options = optionsOf(question);
  const type = String(options?.type ?? "").trim();

  if (type === BANK_SELECTION) {
    return bankIsUsable(question, options) ? BANK_SELECTION : null;
  }

  if (type === "equation") {
    const mode = String(options?.mode ?? "write").trim();
    if (!["balance", "complete", "write"].includes(mode)) return null;
    if (!equationIsUsable(question, options, mode)) return null;
    if (mode === "balance") return EQUATION_BALANCE;
    if (mode === "complete") return EQUATION_COMPLETE;
    return EQUATION_WRITE;
  }

  return null;
}
