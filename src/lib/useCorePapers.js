import { allowedPapersForProfile } from "./practice";

// The Year 9 Core rule for the current student. No fallback and no database check:
// a Year 9 Cambridge student always sees Paper 1 and Paper 3 only.
//   active:  true for Year 9 Cambridge students.
//   allowed: CORE_PAPERS for them, otherwise null (no restriction).
//   pending: always false now. Kept so the pages that wait on it keep working.
// Reads the profile from the auth context, so changing the year on the Profile page applies at once.
export function useYear9Scope(profile) {
  const allowed = allowedPapersForProfile(profile);
  return { active: Boolean(allowed), allowed, pending: false };
}

// The same rule for code that is not a component (parent reports). Resolves to the Core paper
// list for Year 9 Cambridge students, otherwise null.
export async function resolveYear9Scope(profile) {
  return allowedPapersForProfile(profile);
}
