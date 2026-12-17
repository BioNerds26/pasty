// src/lib/mascotWeak.js
//
// The chapter Dodo may name, and her own bar for speaking at all. nextStudy.js owns which chapter
// is weakest; this adds nothing to that rule except the point below which she says nothing, kept
// in its own module so it can be tested without a network or a Supabase client.
import { weakestChapter } from "./nextStudy.js";

// Below this accuracy a chapter is worth revising, so it is worth a sentence. At the bar or above
// the student is doing well enough there and she says nothing about it: naming a chapter he is
// already good at is the kind of wrong that makes him trust the next sentence less.
export const WEAK_ACCURACY = 80;

// The chapter she may name, or null when there is nothing worth saying. The number tested is the
// one the sentence would show (the chapter card's own accuracy, rounded), not the smoothed
// `adjusted` behind the ranking, so a chapter that reads "80%" is never called weakest.
export function weakChapterFor(stats, topics, board) {
  const weak = weakestChapter(stats, topics, board);
  if (!weak?.topic) return null;
  const shown = Math.round(weak.accuracy);
  if (shown >= WEAK_ACCURACY) return null;
  return { ...weak, accuracy: shown };
}

