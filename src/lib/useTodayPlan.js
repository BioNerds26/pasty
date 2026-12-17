// src/lib/useTodayPlan.js
//
// Loads the one thing a page needs to say what today's task is: the student's study settings,
// then todayPlan() from nextStudy.js. The dashboard and the Plan page both call this, so the
// two screens cannot disagree about today.

import { useMemo } from "react";

import { useAuth } from "./auth.jsx";
import { todayPlan } from "./nextStudy.js";
import { useStudyPlan } from "./useStudyPlan.js";
import { useYear9Scope } from "./useCorePapers.js";

export function useTodayPlan(stats, topics) {
  const { board, profile } = useAuth();
  const yearScope = useYear9Scope(profile); // Year 9 Cambridge: Core papers only
  const scope = yearScope.active ? yearScope.allowed : null;
  const { loading, settings } = useStudyPlan();

  const today = useMemo(
    () => todayPlan({ stats: stats ?? null, topics: topics ?? null, board, scope, settings }),
    [stats, topics, board, scope, settings]
  );

  return { loading, settings, today };
}
