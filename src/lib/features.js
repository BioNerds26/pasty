// src/lib/features.js
//
// Reading and writing the feature switches. Who sees what is decided in featureStates.js and which
// features exist is decided in src/features/defs/; this file only talks to the database.
import { useCallback, useEffect, useState } from "react";

import { FEATURES } from "../features";
import { useAuth } from "./auth";
import { featureView, mergeFeatures, normalizeState, undeclaredFeatureRows } from "./featureStates";
import { getFeature, isFeatureDeclared } from "./featureRegistry";
import { supabase } from "./supabase";

// -> { rows, undeclared, error }. On any failure the declared features come back at their default
// states with the error, so the page can say "the table is missing" without switching anything on.
export async function fetchFeatures() {
  const { data, error } = await supabase
    .from("feature_flags")
    .select("key, name, description, state")
    .order("name");
  const rows = data ?? [];
  if (error) {
    return { rows: mergeFeatures([], FEATURES), undeclared: [], error: error.message };
  }
  return {
    rows: mergeFeatures(rows, FEATURES),
    undeclared: undeclaredFeatureRows(rows, FEATURES),
    error: "",
  };
}

export async function setFeatureState(key, state) {
  const def = getFeature(key);
  if (!def) {
    // Nothing outside the declarations gets a switch, so there is nothing here to press.
    throw new Error("This build does not declare that feature, so it has no switch to press.");
  }
  const next = normalizeState(state);
  const { data, error } = await supabase
    .from("feature_flags")
    .update({ state: next, updated_at: new Date().toISOString() })
    .eq("key", key)
    .select("key, state");
  if (error) throw error;
  if (data?.length) return data[0].state;

  // No row yet: the first press creates it, carrying the words from the declaration. This is why a
  // new feature needs no SQL: the switch exists from the declaration, and its row appears the first
  // time anyone presses it.
  const { data: created, error: insertError } = await supabase
    .from("feature_flags")
    .insert({
      key,
      name: def.name,
      description: def.description,
      state: next,
      updated_at: new Date().toISOString(),
    })
    .select("key, state");
  if (insertError) throw insertError;
  if (!created?.length) {
    throw new Error(
      "Nothing was changed. The feature_flags table may be missing, or you may not be an admin."
    );
  }
  return created[0].state;
}

// One read per page load, shared by every caller.
let cache = null;
export function loadFeatures() {
  if (!cache) cache = fetchFeatures();
  return cache;
}
export function clearFeatureCache() {
  cache = null;
}

// Said once per key per page load, not on every render.
const warned = new Set();
function warnUndeclared(key) {
  if (warned.has(key)) return;
  warned.add(key);
  console.error(
    `feature "${key}" is used but never declared in src/features/defs/, so it is off. Add a declaration file to give it a switch.`
  );
}

// The state of one feature, and whether this visitor may open it.
export function useFeature(key) {
  const { isAdmin } = useAuth();
  const [tableState, setTableState] = useState(null); // null = not read yet
  const declared = isFeatureDeclared(key);

  if (!declared) warnUndeclared(key);

  useEffect(() => {
    let alive = true;
    loadFeatures().then(({ rows }) => {
      if (!alive) return;
      setTableState(rows.find((r) => r.key === key)?.state ?? null);
    });
    return () => {
      alive = false;
    };
  }, [key]);

  const loading = tableState === null;
  const view = featureView({ key, tableState, isAdmin, declared });
  return {
    state: view.state,
    declared: view.declared,
    loading,
    visible: !loading && view.visible,
  };
}

// For the admin page: the list, the rows nothing declares, a way to change one, and a reload after
// a change.
export function useFeatures() {
  const [rows, setRows] = useState([]);
  const [undeclared, setUndeclared] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    const result = await fetchFeatures();
    setRows(result.rows);
    setUndeclared(result.undeclared ?? []);
    setError(result.error);
    setLoading(false);
    return result;
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { rows, undeclared, error, loading, reload, setRows };
}
