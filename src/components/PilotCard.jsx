import { MessageCircle } from "lucide-react";

import { PILOT_BUTTON_LABEL, pilotWhatsAppUrl } from "../lib/plan";
import { cx } from "../lib/utils";

// What a student sees instead of a price while the pilot is on.
// One line, one button, no number anywhere: not the price, not a zero, not a payment method.
// If the WhatsApp number is not set the card still renders, without the button, so nothing is a dead link.
export default function PilotCard({ className, note }) {
  const url = pilotWhatsAppUrl();
  return (
    <div
      className={cx(
        "mx-auto w-full max-w-md rounded-2xl border border-border/60 bg-card p-6 text-center sm:p-8",
        className
      )}
    >
      <p className="text-sm text-muted-foreground">
        {note ?? "Pasty Pro is not open yet. Message us on WhatsApp and we will set up your account."}
      </p>
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          dir="rtl"
          className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
        >
          <MessageCircle className="size-5 shrink-0" />
          {PILOT_BUTTON_LABEL}
        </a>
      )}
    </div>
  );
}
