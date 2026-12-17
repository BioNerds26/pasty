// src/components/admin/FeaturesManager.jsx
//
// Every switch in one place: the two site switches at the top, then the features that are still
// being tested, each with two buttons rather than a state to decode.
//
// It is generic on purpose: a feature declares itself in src/features/defs/ and appears here
// without this file being touched, with its row in public.feature_flags on top when there is one.
import { useState } from "react";
import { FlaskConical, TriangleAlert } from "lucide-react";

import Card from "../Card";
import Toast, { useToast } from "../Toast";
import { clearFeatureCache, setFeatureState, useFeatures } from "../../lib/features";
import { FEATURE_STATE_WORDS, featureActions } from "../../lib/featureStates";
import { cx } from "../../lib/utils";

// The site switches are rendered by the admin page itself (maintenance and pilot), because their
// logic and their confirmations live there. This component only places them.
export default function FeaturesManager({ siteSwitches = null }) {
  const { rows, undeclared, error, loading, reload } = useFeatures();
  const [busy, setBusy] = useState("");
  const { toast, show, dismiss } = useToast();

  async function change(feature, action) {
    if (action.to === "everyone") {
      const ok = window.confirm(
        `Show "${feature.name}" to every student?\nEvery student will see it the next time they open the site.`
      );
      if (!ok) return;
    }
    setBusy(feature.key);
    try {
      await setFeatureState(feature.key, action.to);
      clearFeatureCache();
      await reload();
      show(`"${feature.name}": ${FEATURE_STATE_WORDS[action.to]}`);
    } catch (e) {
      show(e.message || "Could not change it", "error");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-6">
      <Toast toast={toast} onClose={dismiss} />

      {siteSwitches && (
        <Card className="p-4">
          <h2 className="text-base font-semibold">The site</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Both of these change what every student sees. Nothing here changes what anyone can open.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">{siteSwitches}</div>
        </Card>
      )}

      <Card className="p-4">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <FlaskConical className="size-4 text-primary" /> Features being tested
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Anything new starts at <strong>On for you only</strong>, so it never reaches a student
          until you turn it on for everyone. <strong>Switch it off</strong> hides it from you too.
        </p>
      </Card>

      {error && (
        <div className="flex gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <p>
            The switches could not be read ({error}). Run{" "}
            <code>supabase/migrations/2026-12-17_13_feature-flags.sql</code> in the Supabase SQL
            Editor, then reload this page. Until then every feature stays on the state its
            declaration gives it: on for you only.
          </p>
        </div>
      )}

      {loading && <p className="text-sm text-muted-foreground">Loading…</p>}

      {!loading && undeclared.length > 0 && (
        <p className="px-1 text-[13px] leading-snug text-muted-foreground">
          {undeclared.length === 1 ? "One switch in the database belongs" : `${undeclared.length} switches in the database belong`}{" "}
          to a feature this build does not have ({undeclared.map((row) => row.key).join(", ")}).{" "}
          {undeclared.length === 1 ? "It is" : "They are"} ignored: a feature gets a switch here by
          declaring itself in <code>src/features/defs/</code>.
        </p>
      )}

      {!loading &&
        rows.map((feature) => (
          <Card key={feature.key} className="p-4">
            <h3 className="text-sm font-semibold">{feature.name}</h3>
            {feature.description && (
              <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
                {feature.description}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="inline-flex items-center gap-1.5 text-[12px] font-medium">
                <span
                  aria-hidden="true"
                  className={cx(
                    "size-2 rounded-full",
                    feature.state === "everyone"
                      ? "bg-emerald-500"
                      : feature.state === "admins"
                        ? "bg-amber-500"
                        : "bg-muted-foreground/40"
                  )}
                />
                {FEATURE_STATE_WORDS[feature.state]}
              </p>

              <div className="flex flex-wrap gap-2">
                {featureActions(feature.state).map((action) => (
                  <button
                    key={action.to}
                    type="button"
                    title={action.hint}
                    disabled={busy === feature.key}
                    onClick={() => change(feature, action)}
                    className={cx(
                      "inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold transition disabled:opacity-60",
                      action.to === "off"
                        ? "border border-border bg-card hover:border-destructive hover:text-destructive"
                        : "bg-primary text-primary-foreground hover:opacity-90"
                    )}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            </div>
          </Card>
        ))}
    </div>
  );
}
