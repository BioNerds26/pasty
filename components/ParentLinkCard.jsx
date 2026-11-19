import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";

import { useParentInvite } from "../lib/parentInvite";
import { fetchMyShare, revokeShare } from "../lib/parentShare";
import Card from "./Card";

const quiet =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border/60 px-4 text-sm font-semibold transition hover:bg-muted disabled:opacity-60";

// Profile: is the parent link working, and a "Stop sharing" button
export default function ParentLinkCard() {
  const { openInvite } = useParentInvite();
  const [share, setShare] = useState(undefined); // undefined = loading/unknown, null = none, object = active
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let off = false;
    fetchMyShare().then((s) => !off && setShare(s));
    return () => {
      off = true;
    };
  }, []);

  async function stop() {
    if (!window.confirm("Stop sharing? The link you sent will stop working. · وقف المشاركة؟ الرابط اللي بعتّه هيقف.")) return;
    setBusy(true);
    setError("");
    try {
      await revokeShare();
      setShare(null);
    } catch {
      setError("Couldn't stop sharing. Check your connection and try again.");
    }
    setBusy(false);
  }

  const until = share?.expires_at
    ? new Date(share.expires_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : "";

  return (
    <Card className="min-w-0 p-4 sm:p-6">
      <h2 className="font-semibold tracking-tight">Parent link · رابط ولي الأمر</h2>
      {share === undefined ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" /> Checking…
        </p>
      ) : share ? (
        <>
          <p className="mt-2 text-sm">
            <span className="font-medium text-emerald-600 dark:text-emerald-400">Active</span> until {until}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={stop} disabled={busy} className={quiet}>
              {busy && <LoaderCircle className="size-4 animate-spin" />} Stop sharing
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted-foreground">No active link.</p>
          <div className="mt-4">
            <button type="button" onClick={() => openInvite()} className={quiet}>
              اطلب من ولي أمرك · Ask my parent
            </button>
          </div>
        </>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      <p className="mt-4 text-xs text-muted-foreground">
        Only people who have the link can see the report. It never shows your phone number or username.
      </p>
    </Card>
  );
}
