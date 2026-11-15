import { Check, Crown, MessageCircle } from "lucide-react";

import { useAuth } from "../lib/auth";
import { PAYMENT_METHODS, PRICE_LABEL, upgradeWhatsAppUrl } from "../lib/plan";
import { boardLabel } from "../lib/practice";
import Modal from "./Modal";

const BENEFITS = [
  "Every chapter of your syllabus, not just the trial chapter",
  "All past papers, by year and session",
  "A video explanation on every question",
  "New questions as they are added",
];

// "Upgrade to Pasty Pro" pop-up. `reason` is a short line about what the student tried to open.
export default function UpgradeModal({ open, onClose, reason }) {
  const { profile, board } = useAuth();
  const url = upgradeWhatsAppUrl(profile, boardLabel(board));
  const methods = PAYMENT_METHODS.filter((m) => m.value);

  return (
    <Modal open={open} onClose={onClose} title="Upgrade to Pasty Pro" maxWidth="max-w-lg">
      <div className="space-y-5">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm shadow-primary/30">
            <Crown className="size-5" />
          </span>
          <div>
            <p className="font-semibold leading-snug">Unlock all of Pasty for your exam board</p>
            {reason && <p className="mt-0.5 text-sm text-muted-foreground">{reason}</p>}
          </div>
        </div>

        <ul className="space-y-2.5">
          {BENEFITS.map((b) => (
            <li key={b} className="flex items-start gap-2.5 text-sm">
              <Check className="mt-0.5 size-4 shrink-0 text-emerald-500" strokeWidth={3} />
              {b}
            </li>
          ))}
        </ul>

        <div className="rounded-xl border border-border bg-muted/50 p-4 text-sm">
          <p className="font-semibold">{PRICE_LABEL || "Message us for the current price"}</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-muted-foreground marker:text-primary">
            <li>
              Pay by InstaPay or Vodafone Cash
              {methods.length > 0 && (
                <>
                  :{" "}
                  {methods.map((m, i) => (
                    <span key={m.label}>
                      {i > 0 && " · "}
                      <strong className="text-foreground">{m.label}</strong> {m.value}
                    </span>
                  ))}
                </>
              )}
              .
            </li>
            <li>Tap the button below and send the receipt screenshot on WhatsApp.</li>
            <li>We check your transfer and switch your account to Pro.</li>
          </ol>
        </div>

        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <MessageCircle className="size-5" /> Send Payment Receipt via WhatsApp
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-muted text-sm font-medium text-muted-foreground"
          >
            <MessageCircle className="size-5" /> Payment contact not set up yet
          </button>
        )}
        <p className="text-center text-xs text-muted-foreground">
          The message will include your name, username and exam board so we can find your account.
        </p>
      </div>
    </Modal>
  );
}
