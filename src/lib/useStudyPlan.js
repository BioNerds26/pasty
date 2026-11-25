import { useCallback, useEffect, useState } from "react";

import { useAuth } from "./auth";
import { supabase } from "./supabase";

const BASE_COLUMNS = "board, school, lessons, exams, current_unit, unit_started_on, days_per_unit";
const FULL_COLUMNS = `${BASE_COLUMNS}, weekly_quiz`;

export function useStudyPlan() {
  const { user, board } = useAuth();
  const userId = user?.id;
  const [state, setState] = useState({ loading: true, settings: null, unavailable: false });

  const load = useCallback(async () => {
    if (!userId || !board) return;
    let res = await supabase.from("study_plan_settings").select(FULL_COLUMNS).eq("user_id", userId).maybeSingle();
    if (res.error && /weekly_quiz/i.test(res.error.message ?? "")) {
      res = await supabase.from("study_plan_settings").select(BASE_COLUMNS).eq("user_id", userId).maybeSingle();
    }
    const { data, error } = res;
    if (error) {
      const missing = error.code === "42P01" || error.code === "PGRST205" || /study_plan_settings/i.test(error.message ?? "");
      setState({ loading: false, settings: null, unavailable: missing });
      return;
    }
    setState({ loading: false, settings: data && data.board === board ? data : null, unavailable: false });
  }, [userId, board]);

  useEffect(() => {
    load();
  }, [load]);

  const save = useCallback(
    async (next) => {
      if (!userId || !board) return { error: new Error("Not signed in") };
      const row = { user_id: userId, board, ...next, updated_at: new Date().toISOString() };
      let res = await supabase.from("study_plan_settings").upsert(row, { onConflict: "user_id" });
      if (res.error && /weekly_quiz/i.test(res.error.message ?? "")) {
        const { weekly_quiz: _ignored, ...baseRow } = row;
        res = await supabase.from("study_plan_settings").upsert(baseRow, { onConflict: "user_id" });
      }
      if (!res.error) setState({ loading: false, settings: { board, ...next }, unavailable: false });
      return { error: res.error };
    },
    [userId, board]
  );

  return { ...state, save };
}
