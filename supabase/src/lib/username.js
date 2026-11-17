// Students log in with a username, but Supabase accounts need an email.
// We turn the username into a private placeholder email. It is never shown
// and never emailed (email confirmation must stay OFF in Supabase).
export const USERNAME_DOMAIN = "pasty.example.com";

export const normalizeUsername = (v = "") => v.trim().toLowerCase();

export const isValidUsername = (v = "") => /^[a-z0-9_.]{3,20}$/.test(v);

export const usernameToEmail = (v = "") =>
  `${normalizeUsername(v)}@${USERNAME_DOMAIN}`;

// Keeps digits and a leading +, e.g. "+20 100 123-4567" -> "+201001234567"
export const normalizePhone = (v = "") => v.replace(/[\s\-().]/g, "");

export const isValidPhone = (v = "") => /^\+?\d{8,15}$/.test(normalizePhone(v));
