// src/components/admin/FeaturesManager.jsx
//
// The list of features that are still being tested, and the switch for each one. It is generic on
// purpose: a new feature is a row in public.feature_flags (or an entry in FEATURE_DEFAULTS), and
// it appears here without touching this file.
import { useState } from "react";
import { FlaskConical, TriangleAlert } from "lucide-react";

import Card from "../Card";
import Toast, { useToast } from "../Toast";
import { clearFeatureCache, setFeatureState, useFeatures } from "../../lib/features";
import { FEATURE_STATES, FEATURE_STATE_HINTS, FEATURE_STATE_LABELS } from "../../lib/featureStates";
import { cx } from "../../lib/utils";

export default function FeaturesManager() {
  const { rows, error, loading, reload } = useFeatures();
  const [busy, setBusy] = useState("");
  const { toast, show, dismiss } = useToast();

  async function change(feature, state) {
    if (feature.state === state) return;
    if (state === "everyone") {
      const ok = window.confirm(
        `Show "${feature.name}" to every student?\nEvery student will see it the next time they open the site.`
      );
      if (!ok) return;
    }
    setBusy(feature.key);
    try {
      await setFeatureState(feature.key, state);
      clearFeatureCache();
      await reload();
      show(`"${feature.name}" is now: ${FEATURE_STATE_LABELS[state]}`);
    } catch (e) {
      show(e.message || "Could not change it", "error");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-4">
      <Toast toast={toast} onClose={dismiss} />

      <Card className="p-4">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <FlaskConical className="size-4 text-primary" /> Features being tested
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Anything new starts at <strong>Admins only</strong>, so it never reaches a student until
          you switch it to <strong>Everyone</strong>. <strong>Off</strong> hides it from you as well.
        </p>
      </Card>

      {error && (
        <div className="flex gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <p>
            The switches could not be read ({error}). Run{" "}
            <code>supabase/migrations/2026-12-17_13_feature-flags.sql</code> in the Supabase SQL
            Editor, then reload this page. Until then every feature is on the state written in{" "}
            <code>src/lib/featureStates.js</code>.
          </p>
        </div>
      )}

      {loading && <p className="text-sm text-muted-foreground">Loading…</p>}

      {!loading &&
        rows.map((feature) => (
          <Card key={feature.key} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold">{feature.name}</h3>
                {feature.description && (
                  <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
                    {feature.description}
                  </p>
                )}
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {FEATURE_STATE_HINTS[feature.state]}
                </p>
              </div>

              <div className="inline-flex shrink-0 rounded-full border border-border bg-card p-1">
                {FEATURE_STATES.map((state) => (
                  <button
                    key={state}
                    type="button"
                    aria-pressed={feature.state === state}
                    disabled={busy === feature.key}
                    onClick={() => change(feature, state)}
                    className={cx(
                      "rounded-full px-3 py-1.5 text-xs font-medium transition disabled:opacity-60",
                      feature.state === state
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {FEATURE_STATE_LABELS[state]}
                  </button>
                ))}
              </div>
            </div>
          </Card>
        ))}
    </div>
  );
}
