import { useCallback, useEffect, useState } from "react";

import { useAuth } from "./auth";
import { supabase } from "./supabase";

const COLUMNS = "board, school, lessons, exams, current_unit, unit_started_on, days_per_unit";

// Loads and saves the student's study planner settings (one row in study_plan_settings).
// settings === null means "not set up yet". unavailable = true when the table does not exist (migration not run).
export function useStudyPlan() {
  const { user, board } = useAuth();
  const userId = user?.id;
  const [state, setState] = useState({ loading: true, settings: null, unavailable: false });

  const load = useCallback(async () => {
    if (!userId || !board) return;
    const { data, error } = await supabase.from("study_plan_settings").select(COLUMNS).eq("user_id", userId).maybeSingle();
    if (error) {
      const missing = error.code === "42P01" || error.code === "PGRST205" || /study_plan_settings/i.test(error.message ?? "");
      setState({ loading: false, settings: null, unavailable: missing });
      return;
    }
    // a row saved for another board is ignored
    setState({ loading: false, settings: data && data.board === board ? data : null, unavailable: false });
  }, [userId, board]);

  useEffect(() => {
    load();
  }, [load]);

  // next: { school, lessons, exams, current_unit, unit_started_on, days_per_unit }
  const save = useCallback(
    async (next) => {
      if (!userId || !board) return { error: new Error("Not signed in") };
      const row = { user_id: userId, board, ...next, updated_at: new Date().toISOString() };
      const { error } = await supabase.from("study_plan_settings").upsert(row, { onConflict: "user_id" });
      if (!error) setState({ loading: false, settings: { board, ...next }, unavailable: false });
      return { error };
    },
    [userId, board]
  );

  return { ...state, save };
}