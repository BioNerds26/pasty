// ============================================================
// EDIT THESE FOUR THINGS before you launch (it is the only file you need to change).
// Open this file on GitHub, click the pencil icon, change the values, then Commit.
// ============================================================

// Your WhatsApp number for receiving payment receipts. Country code first, digits only.
// Example for Egypt: "201001234567"
export const WHATSAPP_NUMBER = "01092855505";

// What Pasty Pro costs, shown in the upgrade pop-up. Example: "EGP 500 per year"
export const PRICE_LABEL = "500";

// Where students send the money. Leave a value empty ("") to hide that line.
// Example: { label: "InstaPay", value: "yourname@instapay" }
export const PAYMENT_METHODS = [
  { label: "InstaPay", value: "01114844797" },
  { label: "Vodafone Cash", value: "01092855505" },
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

// Link that opens WhatsApp to you with the student's details already typed
export function upgradeWhatsAppUrl(profile, boardName) {
  const digits = waDigits(WHATSAPP_NUMBER);
  if (!digits) return null;
  const text = [
    "Hello! I'd like to activate Pasty Pro.",
    "",
    `Name: ${profile?.full_name ?? ""}`,
    `Username: ${profile?.username ?? ""}`,
    `Exam board: ${boardName ?? ""}`,
    "",
    "I have sent the payment. My receipt is attached to this message.",
  ].join("\n");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
