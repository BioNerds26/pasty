// Students have a username AND (since Stage 11) a real email.
//
// Accounts made before Stage 11 ("legacy" accounts) have no real email: Supabase needs one, so they were given a
// private placeholder, username@pasty.example.com. It is never shown and never emailed. They keep logging in with
// their username, and Profile offers them a card to add a real recovery email.
export const USERNAME_DOMAIN = "pasty.example.com";

export const normalizeUsername = (v = "") => v.trim().toLowerCase();

// A username never contains "@" (only a-z 0-9 _ .). That is what lets the login box tell the two apart:
// text with "@" is an email, anything else is a username. The same rule is enforced by the profiles table.
export const isValidUsername = (v = "") => /^[a-z0-9_.]{3,20}$/.test(v);

// True for the placeholder email of a legacy account (name@pasty.example.com)
export const isSyntheticEmail = (v = "") =>
  String(v ?? "").trim().toLowerCase().endsWith(`@${USERNAME_DOMAIN}`);

export const normalizeEmail = (v = "") => String(v ?? "").trim().toLowerCase();

// A simple check, on purpose: something@domain.tld with no spaces. The placeholder domain is not a real email.
export const isValidEmail = (v = "") =>
  v.length <= 254 && /^[^\s@]+@([^\s@.]+\.)+[^\s@.]{2,}$/.test(v) && !isSyntheticEmail(v);

// Keeps digits and a leading +, e.g. "+20 100 123-4567" -> "+201001234567"
export const normalizePhone = (v = "") => v.replace(/[\s\-().]/g, "");

export const isValidPhone = (v = "") => /^\+?\d{8,15}$/.test(normalizePhone(v));
