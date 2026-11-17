import { useState } from "react";
import { Check, Download, EllipsisVertical, Share, SquarePlus } from "lucide-react";

import { usePWAInstall } from "../lib/usePWAInstall";
import Card from "./Card";

const primaryButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-90";

// "Install Pasty App" card for the Profile page. It stays hidden once Pasty runs as an installed app.
// It is deliberately NOT on the landing page: no pop-ups for visitors.
export default function InstallAppCard() {
  const { standalone, canPrompt, ios, install } = usePWAInstall();
  const [outcome, setOutcome] = useState("");

  if (standalone || outcome === "accepted") return null;

  async function onInstall() {
    setOutcome(await install());
  }

  return (
    <Card className="min-w-0 space-y-4 p-4 sm:p-6">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
          <Download className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 className="font-semibold tracking-tight">Install Pasty App</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Put Pasty on your home screen. It opens full screen like a normal app and starts faster.
          </p>
        </div>
      </div>

      {canPrompt ? (
        <button type="button" onClick={onInstall} className={primaryButton}>
          <Download className="size-4" /> Install Pasty App
        </button>
      ) : ios ? (
        <ol className="space-y-2.5 rounded-xl bg-muted/50 p-4 text-sm">
          <li className="flex items-start gap-2.5">
            <Share className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>
              Tap the <strong>Share</strong> button in Safari.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <SquarePlus className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>
              Choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
            </span>
          </li>
        </ol>
      ) : (
        <p className="flex items-start gap-2.5 rounded-xl bg-muted/50 p-4 text-sm">
          <EllipsisVertical className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>
            Open your browser menu and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.
          </span>
        </p>
      )}

      {outcome === "dismissed" && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Check className="size-3.5" /> No problem. You can install it any time from here.
        </p>
      )}
    </Card>
  );
}
