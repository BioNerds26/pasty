import { Link } from "react-router-dom";

import { OPERATOR_NAME, SUPPORT_EMAIL } from "../lib/site";
import { WHATSAPP_NUMBER, waDigits } from "../lib/plan";

// TODO: legal review before commercial launch
// Shared layout for /privacy and /terms: Arabic first, English below. Empty details from src/lib/site.js are hidden.

export function Section({ title, children }) {
  return (
    <section className="space-y-2">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function List({ items }) {
  return (
    <ul className="list-disc space-y-1.5 ps-5 text-sm leading-relaxed text-muted-foreground">
      {items.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  );
}

export const P = ({ children }) => <p className="text-sm leading-relaxed text-muted-foreground">{children}</p>;

// "Who to contact" lines, shown only for what is filled in
export function Contact({ ar }) {
  const wa = waDigits(WHATSAPP_NUMBER);
  const parts = [];
  if (wa) parts.push(ar ? `واتساب: ${wa}` : `WhatsApp: ${wa}`);
  if (SUPPORT_EMAIL) parts.push(ar ? `البريد: ${SUPPORT_EMAIL}` : `Email: ${SUPPORT_EMAIL}`);
  if (parts.length === 0) return null;
  return <P><span dir="ltr">{parts.join(" · ")}</span></P>;
}

export const operator = () => OPERATOR_NAME || "Pasty";

export default function LegalPage({ titleAr, titleEn, ar, en }) {
  return (
    <article className="mx-auto max-w-2xl space-y-10 pb-6">
      <div dir="rtl" lang="ar" className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight">{titleAr}</h1>
        {ar}
      </div>
      <hr className="border-border/60" />
      <div dir="ltr" lang="en" className="space-y-6">
        <h2 className="text-2xl font-semibold tracking-tight">{titleEn}</h2>
        {en}
      </div>
      <p className="text-center text-sm">
        <Link to="/privacy" className="text-muted-foreground hover:text-foreground">Privacy · الخصوصية</Link>
        <span className="mx-3 text-muted-foreground">|</span>
        <Link to="/terms" className="text-muted-foreground hover:text-foreground">Terms · الشروط</Link>
      </p>
    </article>
  );
}
