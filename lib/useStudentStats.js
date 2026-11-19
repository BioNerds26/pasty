import { useEffect, useState } from "react";

import { computeStats, fetchAnswers, fetchBookmarkCount, fetchTopics } from "./analytics";
import { useAuth } from "./auth";

// Loads everything the dashboard, revision planner and parent report need,
// for the student's own exam board only.
export function useStudentStats() {
  const { user, board, answersVersion } = useAuth(); // answersVersion: reload after guest answers are saved
  const userId = user?.id;
  const [state, setState] = useState({ loading: true, error: false, data: null });

  useEffect(() => {
    if (!userId || !board) return;
    let cancelled = false;
    setState({ loading: true, error: false, data: null });

    Promise.all([fetchAnswers(board), fetchTopics(board), fetchBookmarkCount(board)])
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
  }, [userId, board, answersVersion]);

  return state;
}
