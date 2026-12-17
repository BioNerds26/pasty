// Where a practice session is kept: on the server so it follows the student from one device to
// another, and in this browser so the resume card is instant and so an offline session still
// survives a closed tab.
//
// The table is optional. If it is missing, or the network is down, or the write is refused, every
// function here falls back to this browser's copy (src/lib/activeSession.js) and the app keeps
// working exactly as it did before the table existed.

import { clearActiveSession, readActiveSession, saveActiveSession } from "./activeSession";
import { fromSessionRow, isResumable, newerOf, normaliseSession, toSessionRow } from "./practiceSession";
import { supabase } from "./supabase";

export const SESSION_TABLE = "practice_sessions";

// Write the session to this browser at once, then to the server.
// Resolves to where it actually landed: "server", "local", or "none".
export async function saveSession(userId, session) {
  const record = normaliseSession(session);
  if (!userId || !record) return "none";

  saveActiveSession(userId, record); // this browser first: it can never fail the student

  try {
    const row = toSessionRow(userId, record);
    const { error } = await supabase.from(SESSION_TABLE).upsert(row, { onConflict: "user_id" });
    if (error) {
      console.warn("practice session kept in this browser only:", error.message);
      return "local";
    }
    return "server";
  } catch (thrown) {
    // A dead network is not an error the student should ever see: the browser copy is enough.
    console.warn("practice session kept in this browser only:", thrown?.message ?? thrown);
    return "local";
  }
}

// The session to continue: the newer of the server's copy and this browser's copy, or null.
export async function loadSession(userId, board) {
  const local = readActiveSession(userId, board);
  if (!userId) return local;

  let data = null;
  try {
    const res = await supabase.from(SESSION_TABLE).select("*").eq("user_id", userId).maybeSingle();
    if (res.error) return local; // no table yet, or offline: this browser's copy is still good
    data = res.data;
  } catch {
    return local;
  }

  const remote = fromSessionRow(data);
  const best = newerOf(isResumable(local, board) ? local : null, isResumable(remote, board) ? remote : null);
  return best;
}

// The session is finished or thrown away: forget it here and on the server.
export async function clearSession(userId) {
  if (!userId) return;
  clearActiveSession(userId);
  try {
    const { error } = await supabase.from(SESSION_TABLE).delete().eq("user_id", userId);
    if (error) console.warn("practice session not removed from the server:", error.message);
  } catch {
    /* offline: the row is gone next time the session is finished with a connection */
  }
}
