import { useEffect, useState } from "react";

import { allowedPapersForProfile, CORE_PAPERS } from "./practice";
import { supabase } from "./supabase";

// One shared check for the whole app: are there published Cambridge Core questions yet?
// Until there are, Year 9 students keep the full paper list, so they never face an empty pool.
// Asked once per page load and shared by every page.
let coreCheck = null; // Promise<boolean>

export function hasCoreQuestions() {
  if (!coreCheck) {
    coreCheck = supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("board", "cambridge_0610")
      .eq("is_published", true)
      .in("paper", CORE_PAPERS)
      .then(({ count, error }) => {
        if (error) {
          coreCheck = null; // try again next time
          return false;
        }
        return (count ?? 0) > 0;
      });
  }
  return coreCheck;
}

// The same rule for code that is not a component (parent reports). Resolves to the Core paper
// list when Core mode applies, otherwise null.
export async function resolveYear9Scope(profile) {
  const allowed = allowedPapersForProfile(profile);
  if (!allowed) return null;
  return (await hasCoreQuestions()) ? allowed : null;
}

// The Year 9 Core rule for the current student.
//   active:  true when Core mode applies. `allowed` is then the paper list to use.
//   allowed: CORE_PAPERS when active, otherwise null (no restriction).
//   pending: true while the Core check is running. Pages should wait before loading questions.
// Reads the profile from the auth context, so changing the year on the Profile page applies at once.
export function useYear9Scope(profile) {
  const restricted = allowedPapersForProfile(profile); // CORE_PAPERS (stable reference) or null
  const [hasCore, setHasCore] = useState(null);

  useEffect(() => {
    if (!restricted) return;
    let cancelled = false;
    hasCoreQuestions().then((value) => {
      if (!cancelled) setHasCore(value);
    });
    return () => {
      cancelled = true;
    };
  }, [restricted]);

  if (!restricted) return { active: false, allowed: null, pending: false };
  if (hasCore === null) return { active: false, allowed: null, pending: true };
  return hasCore
    ? { active: true, allowed: restricted, pending: false }
    : { active: false, allowed: null, pending: false };
}
