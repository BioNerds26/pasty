// src/lib/features.js
//
// Reading and writing the feature switches. The rule for who sees what lives in
// featureStates.js; this file only talks to the database.
import { useCallback, useEffect, useState } from "react";

import { useAuth } from "./auth";
import { FEATURE_DEFAULTS, isFeatureVisible, mergeFeatures, normalizeState } from "./featureStates";
import { supabase } from "./supabase";

// -> { rows, error }. On any failure the fallback states are returned with the error, so the
// page can say "the table is missing" without switching anything on.
export async function fetchFeatures() {
  const { data, error } = await supabase
    .from("feature_flags")
    .select("key, name, description, state")
    .order("name");
  if (error) {
    return { rows: mergeFeatures([]), error: error.message };
  }
  return { rows: mergeFeatures(data ?? []), error: "" };
}

export async function setFeatureState(key, state) {
  const next = normalizeState(state);
  const { data, error } = await supabase
    .from("feature_flags")
    .update({ state: next, updated_at: new Date().toISOString() })
    .eq("key", key)
    .select("key, state");
  if (error) throw error;
  if (!data?.length) {
    throw new Error(
      "Nothing was changed. The feature_flags table may be missing, or you may not be an admin."
    );
  }
  return data[0].state;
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

// The state of one feature, and whether this visitor may open it.
export function useFeature(key) {
  const { isAdmin } = useAuth();
  const [state, setState] = useState(null);

  useEffect(() => {
    let alive = true;
    loadFeatures().then(({ rows }) => {
      if (!alive) return;
      setState(rows.find((r) => r.key === key)?.state ?? FEATURE_DEFAULTS[key]?.state ?? "admins");
    });
    return () => {
      alive = false;
    };
  }, [key]);

  const loading = state === null;
  return {
    state,
    loading,
    visible: !loading && isFeatureVisible(state, isAdmin),
  };
}

// For the admin page: the list, a way to change one, and a reload after a change.
export function useFeatures() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    const result = await fetchFeatures();
    setRows(result.rows);
    setError(result.error);
    setLoading(false);
    return result;
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { rows, error, loading, reload, setRows };
}
