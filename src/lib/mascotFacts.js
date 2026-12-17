// src/lib/mascotFacts.js
//
// What Dodo reads before she says anything. Her job is to answer the one question a student cannot
// answer for himself - "what should I revise right now?" - so she does not decide it: she asks
// src/lib/nextStudy.js, the one place that answers it, exactly as the dashboard's chapter card and
// the plan do. There is one rule for what is weakest and she must not compute her own.
//
// What she adds is the second half of the sentence: how many questions in that chapter are still
// not put right, counted from his own answers. If there is nothing true to say she says nothing.
//
// One read per page load, on the first tap, never on page load: a mascot must not make the
// dashboard slower for the students who never touch her.
import { computeStats, fetchAnswers, fetchTopics } from "./analytics";
import { weakChapterFor } from "./mascotWeak";

let cache = null; // { key, promise }

const isFullMarks = (row) => {
  const max = Number(row?.question?.max_marks);
  if (row?.marks_awarded != null && max > 0) return Number(row.marks_awarded) >= max;
  return Boolean(row?.is_correct);
};

// The questions whose latest answer did not earn full marks: what is left to put right. Answers
// arrive newest first, so the first row seen for a question is its latest.
function countToFix(rows) {
  const seen = new Set();
  let toFix = 0;
  for (const row of rows) {
    if (seen.has(row.question_id)) continue;
    seen.add(row.question_id);
    if (!isFullMarks(row)) toFix += 1;
  }
  return toFix;
}

// -> { attempts, weak: { topicId, title, accuracy, toFix } | null, missed }
export async function loadMascotFacts(board, version = 0) {
  if (!board) return null;
  const key = `${board}|${version}`;
  if (cache?.key === key) return cache.promise;

  const promise = (async () => {
    const [answers, topics] = await Promise.all([fetchAnswers(board), fetchTopics(board)]);
    const stats = computeStats(answers, topics);
    if (!stats.attempts) return { attempts: 0, weak: null, missed: 0 };

    // nextStudy owns the rule: the evidence bar, the ordering and the chapter itself. The only
    // thing added here is her own bar for speaking at all.
    const weak = weakChapterFor(stats, topics, board);
    if (weak?.topic) {
      const inChapter = answers.filter((a) => a.question?.topic_id === weak.topic.id);
      return {
        attempts: stats.attempts,
        weak: {
          topicId: weak.topic.id,
          title: weak.topic.title,
          // The number the chapter card shows the student, not the smoothed `adjusted` behind it.
          accuracy: weak.accuracy,
          toFix: countToFix(inChapter),
        },
        missed: 0,
      };
    }

    return { attempts: stats.attempts, weak: null, missed: countToFix(answers) };
  })().catch(() => {
    // A failed read means she has nothing true to say, which is a valid answer: react, stay quiet.
    cache = null;
    return null;
  });

  cache = { key, promise };
  return promise;
}

// Called when the account's answers change behind the page (guest answers saved at signup).
export function clearMascotFacts() {
  cache = null;
}
