import { useEffect, useState } from "react";

import { computeStats, fetchAnswers, fetchBookmarkCount, fetchTopics } from "./analytics";
import { useAuth } from "./auth";

// Loads everything the dashboard, revision planner and parent report need.
export function useStudentStats() {
  const { user } = useAuth();
  const userId = user?.id;
  const [state, setState] = useState({ loading: true, error: false, data: null });

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setState({ loading: true, error: false, data: null });

    Promise.all([fetchAnswers(), fetchTopics(), fetchBookmarkCount()])
      .then(([answers, topics, bookmarkCount]) => {
        if (cancelled) return;
        setState({
          loading: false,
          error: false,
          data: { answers, topics, bookmarkCount, stats: computeStats(answers, topics) },
        });
      })
      .catch(() => {
        if (!cancelled) setState({ loading: false, error: true, data: null });
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  return state;
}
