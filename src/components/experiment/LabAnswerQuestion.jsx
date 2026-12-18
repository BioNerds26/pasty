// src/components/experiment/LabAnswerQuestion.jsx
//
// The one step every lab ends in: one real past-paper question from the bank, marked the way the
// bank marks it.
//
// A lab declares its anchor (an id, and the code a student reads) in its definition and this
// component does the rest, so a second experiment gets the ending by declaring one field rather
// than by copying a page. Three things it refuses to do:
//   - it never renders an empty step: a lab with no anchor configured says so in one plain line and
//     leaves the student at his results;
//   - it never mounts a question whose mark would be a dead end (no signed-in student, no question,
//     or a question with no topic, which would reach the dashboard and never the plan);
//   - it never shows a failed load as if it were still loading.
import { useEffect, useState } from "react";

import QuestionCard from "../QuestionCard";
import { labAnswerProblem } from "../../lib/labAnswer";
import { supabase } from "../../lib/supabase";

const noop = () => {};

export const NO_ANCHOR_LINE = "The past-paper question for this experiment is not attached yet.";

export default function LabAnswerQuestion({ anchor, userId, onMarked, draft = {}, onDraft = noop }) {
  const questionId = anchor?.questionId ?? null;
  const [question, setQuestion] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!questionId) return undefined;
    let alive = true;
    setQuestion(null);
    setError("");
    supabase
      .from("questions")
      .select("*")
      .eq("id", questionId)
      .maybeSingle()
      .then(({ data, error: fetchError }) => {
        if (!alive) return;
        if (fetchError) setError(fetchError.message);
        else if (!data) setError("The question bank did not return that question.");
        else setQuestion(data);
      });
    return () => {
      alive = false;
    };
  }, [questionId]);

  if (!questionId) {
    return (
      <p className="rounded-xl border border-border/60 bg-muted/40 px-3 py-2 text-[12px] text-muted-foreground">
        {NO_ANCHOR_LINE}
      </p>
    );
  }

  const problem = question ? labAnswerProblem({ userId, question }) : "";

  return (
    <div className="space-y-3">
      {anchor.code && (
        <div className="rounded-xl border border-border/60 bg-muted/40 p-3">
          <p className="text-[12px] leading-snug">
            The same skill in Cambridge&apos;s words. This is a real Paper 6 question from the bank,{" "}
            {anchor.code}.
          </p>
        </div>
      )}
      {error && (
        <p className="rounded-xl border border-amber-400/70 bg-amber-50 px-3 py-2 text-[12px] text-amber-900">
          The question did not load: {error}
        </p>
      )}
      {problem && (
        <p className="rounded-xl border border-amber-400/70 bg-amber-50 px-3 py-2 text-[12px] text-amber-900">
          This question cannot be marked here: {problem}.
        </p>
      )}
      {!question && !error && <p className="text-[12px] text-muted-foreground">Loading the question…</p>}
      {question && !problem && (
        <QuestionCard
          key={question.id}
          question={question}
          userId={userId ?? null}
          mode="tutor"
          draft={draft}
          onDraft={onDraft}
          bookmarked={false}
          onToggleBookmark={noop}
          onAnswered={(id, result) => onMarked?.(result)}
          isLast
          onNext={noop}
        />
      )}
    </div>
  );
}
