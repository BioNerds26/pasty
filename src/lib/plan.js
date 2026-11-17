// ============================================================
// EDIT THESE THINGS before you launch (this is the only file you need to change).
// Open this file on GitHub, click the pencil icon, change the values, then Commit.
// ============================================================

// Your WhatsApp number for receiving payment receipts. Country code first, digits only.
export const WHATSAPP_NUMBER = "201092855505";

// The Vodafone Cash number students send the money to (shown with a Copy button).
export const VODAFONE_CASH_NUMBER = "01092855505";

// The InstaPay number (shown with a Copy button, next to Vodafone Cash).
export const INSTAPAY_NUMBER = "01114844797";

// The subscription plans shown in the upgrade pop-up. Prices are in Egyptian Pounds (EGP).
// `days` is how long Pro lasts. The admin panel buttons (+1 Month, +3 Months, +Full Session)
// add 30, 90 and 180 days, so keep those numbers matching if you change a plan.
export const PLANS = [
  { id: "monthly", name: "Monthly Plan", price: 500, period: "/ month", days: 30, months: 1 },
  {
    id: "quarter",
    name: "3-Month Plan",
    price: 1300,
    period: "/ 3 months",
    days: 90,
    months: 3,
    badge: "Save 200 EGP",
  },
  {
    id: "session",
    name: "Full Session Plan",
    price: 1800,
    period: "/ complete session (6 months)",
    days: 180,
    months: 6,
    badge: "Best Value · Complete Exam Prep",
    best: true,
  },
];

// What every plan includes
export const PLAN_FEATURES = [
  "Classified questions: every chapter of your syllabus",
  "All past papers, by year and session",
  "Video explanations on every question",
  "Revision planner built around your weak spots",
];

// Which chapter free students can practise as a trial (Chapter 1 of their board).
// This number must match the database rule in supabase/phase5.sql (is_trial_topic).
export const FREE_TRIAL_CHAPTER = 1;

// ------------------------------------------------------------

export const isConfigured = Boolean(String(WHATSAPP_NUMBER).replace(/\D/g, ""));

// "pro" (active), "expired" (was Pro, date passed) or "free"
export function planOf(profile, now = new Date()) {
  const tier = profile?.subscription_tier;
  const expires = profile?.subscription_expires_at ? new Date(profile.subscription_expires_at) : null;
  if (tier !== "pro") return { state: "free", active: false, expires: null };
  if (expires && expires <= now) return { state: "expired", active: false, expires };
  return { state: "pro", active: true, expires };
}

export const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString(undefined, { dateStyle: "medium" }) : "";

export const waDigits = (phone) =>
  String(phone || "")
    .replace(/\D/g, "")
    .replace(/^00/, "");

export const formatEgp = (amount) => `${Number(amount).toLocaleString("en-US")} EGP`;

// Link that opens WhatsApp to you with the student's details and chosen plan already typed
export function upgradeWhatsAppUrl(profile, boardName, plan) {
  const digits = waDigits(WHATSAPP_NUMBER);
  if (!digits) return null;
  const text = [
    "Hello! I have paid for Pasty Pro (Vodafone Cash / InstaPay).",
    "",
    `Name: ${profile?.full_name ?? ""}`,
    `Username: ${profile?.username ?? ""}`,
    `Exam board: ${boardName ?? ""}`,
    `Plan: ${plan?.name ?? ""}`,
    `Price: ${plan ? formatEgp(plan.price) : ""}`,
    "",
    "My payment receipt is attached to this message.",
  ].join("\n");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
