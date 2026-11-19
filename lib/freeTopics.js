import { useEffect, useState } from "react";

import { supabase } from "./supabase";

// Which chapters are free is decided in the admin panel ("Free topics") and stored in topics.is_free_topic.
// This file is the one place the website reads that list for its wording ("Chapter 1 is open as a trial").
// The real lock is the database rule (is_trial_topic), never these labels.

// Free top-level chapters. Pass a board to limit them to that board (students only ever see their own board anyway,
// and guests only ever get free topics, so the database already filters most of this).
export async function fetchFreeTopics(board) {
  let q = supabase
    .from("topics")
    .select("id, board, chapter_number, title")
    .eq("is_free_topic", true)
    .is("parent_id", null)
    .order("chapter_number");
  if (board) q = q.eq("board", board);
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

// null while loading, then the list (an empty list also when it could not be loaded: the wording just falls back)
export function useFreeTopics(board) {
  const [topics, setTopics] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setTopics(null);
    fetchFreeTopics(board)
      .then((list) => !cancelled && setTopics(list))
      .catch(() => !cancelled && setTopics([]));
    return () => {
      cancelled = true;
    };
  }, [board]);

  return topics;
}

const chapterNumbers = (topics) =>
  [...new Set((topics ?? []).map((t) => t.chapter_number))].sort((a, b) => a - b);

function joinNumbers(nums) {
  if (nums.length <= 2) return nums.join(" and ");
  return `${nums.slice(0, -1).join(", ")} and ${nums[nums.length - 1]}`;
}

// "Chapter 1" / "Chapters 1 and 3" / "Chapters 1, 3 and 5". Empty text when nothing is free (or not loaded yet).
export function freeChaptersLabel(topics) {
  const nums = chapterNumbers(topics);
  if (nums.length === 0) return "";
  return `${nums.length === 1 ? "Chapter" : "Chapters"} ${joinNumbers(nums)}`;
}

// A short sentence such as "Chapter 1 is open as a trial." (phrase = "open as a trial").
// Empty text when nothing is free or the list has not loaded, so callers can simply leave it out.
export function freeNote(topics, phrase) {
  const label = freeChaptersLabel(topics);
  if (!label) return "";
  const verb = chapterNumbers(topics).length === 1 ? "is" : "are";
  return `${label} ${verb} ${phrase}.`;
}

// Pricing card on the home page: "Chapter 1 access" when every board has the same free chapters,
// otherwise a general wording (the two boards can have different free topics).
export function freeAccessItem(topics) {
  const fallback = "Free starter chapters";
  if (!topics || topics.length === 0) return fallback;
  const byBoard = new Map();
  for (const t of topics) byBoard.set(t.board, [...(byBoard.get(t.board) ?? []), t]);
  const labels = new Set([...byBoard.values()].map(freeChaptersLabel));
  return labels.size === 1 ? `${[...labels][0]} access` : fallback;
}
