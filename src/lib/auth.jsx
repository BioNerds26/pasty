import { createContext, useContext, useEffect, useRef, useState } from "react";
import Toast, { useToast } from "../components/Toast";
import { migrateGuestAnswers } from "./guest";
import { planOf } from "./plan";
import { PROFILE_STATE, classifyProfileResult } from "./profileState";
import { clearStoredRef, readStoredRef } from "./referral";
import { supabase } from "./supabase";

const BASE_COLUMNS =
  "id, full_name, role, username, school, school_year, phone, parent_phone, target_grade, board, is_admin, subscription_tier, subscription_expires_at, referral_code, referred_by, has_completed_challenge, onboarding_done";
const PROFILE_COLUMNS = `${BASE_COLUMNS}, practice_layout`;

// Loads one profile. If the practice_layout column has not been added to the database yet
// (supabase/profile-settings.sql not run), fall back to the old columns so nobody is locked out.
async function fetchProfile(userId) {
  let res = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", userId).single();
  if (res.error && /practice_layout/i.test(res.error.message || "")) {
    res = await supabase.from("profiles").select(BASE_COLUMNS).eq("id", userId).single();
  }
  return res;
}

// Put the profile row back when the session is real but the row is not.
// Only the database may create it: the client has no insert right on profiles, and the function
// refuses when the auth user behind the token no longer exists (a deleted account keeps a working
// token until it expires). If the function has not been deployed yet, the call fails cleanly and
// the page says what happened instead of waiting.
async function ensureProfile() {
  try {
    const { data, error } = await supabase.rpc("ensure_my_profile");
    if (error) return { data: null, error };
    const row = Array.isArray(data) ? data[0] : data;
    if (row && row.id) return { data: row, error: null };
    return { data: null, error: { message: "The account behind this sign-in no longer exists." } };
  } catch (err) {
    return { data: null, error: err };
  }
}

// ---- Log in with "username or email" ----------------------------------------------------------------------------
// Text with "@" is an email and is used as it is. Anything else is a username: the database function login_email_for
// turns it into the account's login email (it is throttled, and answers with a fixed fake address for unknown names,
// so the password check that follows simply fails the same way as for a wrong password).
//
// Resolves to { error: null } or { error: "credentials" | "throttled" | "network" | "other" }.
// Only "credentials" is shown for a wrong username, a wrong email or a wrong password, so nothing reveals which exist.
const FAKE_EMAIL = "no-such-user@invalid.invalid";
const isNetworkError = (err) =>
  err?.name === "AuthRetryableFetchError" || /failed to fetch|network|load failed/i.test(String(err?.message || ""));

export async function signInWithIdentifier(identifier, password) {
  const ident = String(identifier ?? "").trim().toLowerCase();
  if (!ident || !password) return { error: "credentials" };

  let email = ident;
  if (!ident.includes("@")) {
    const { data, error } = await supabase.rpc("login_email_for", { p_identifier: ident });
    if (error) {
      if (error.code === "54000" || /too many attempts/i.test(error.message || "")) return { error: "throttled" };
      return { error: isNetworkError(error) ? "network" : "other" };
    }
    email = typeof data === "string" && data ? data : FAKE_EMAIL;
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (!error) return { error: null };
  if (error.status === 429 || /rate limit|too many/i.test(`${error.code || ""} ${error.message || ""}`)) {
    return { error: "throttled" };
  }
  if (isNetworkError(error)) return { error: "network" };
  if (error.status === 400 || error.code === "invalid_credentials" || /invalid login credentials/i.test(error.message || "")) {
    return { error: "credentials" };
  }
  return { error: "other" };
}

export const AuthContext = createContext({
  session: null,
  user: null,
  profile: null, // { id, full_name, username, school, school_year, board, ... }
  isAdmin: false, // true only when profiles.is_admin is set
  isPro: false, // Pro (or admin): everything unlocked
  plan: { state: "free", active: false, expires: null }, // "pro" | "expired" | "free"
  isExpired: false, // was Pro, the end date has passed: treated as free, asked to renew
  board: null, // "cambridge_0610" or "edexcel_4bi1": the student's locked exam board
  loading: true, // true until we know whether someone is logged in
  profileState: "ready", // "loading" | "ready" | "missing" | "error": see lib/profileState.js
  profileLoading: false,
  retryProfile: () => {}, // ask for the profile again, for the "try again" button
  guestSettled: false, // true once guest answers and the invite code were handled for this login
  answersVersion: 0, // goes up when answers are added to the account behind the scenes (guest answers saved at signup)
  signOut: async () => {},
  patchProfile: () => {}, // update the loaded profile after the student saves changes
});

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [profileState, setProfileState] = useState(PROFILE_STATE.loading);
  const [profileNonce, setProfileNonce] = useState(0); // bumped by retryProfile()
  const [, tick] = useState(0); // bumped to re-check the plan when it runs out, or when the tab comes back
  const [answersVersion, setAnswersVersion] = useState(0);
  const { toast, show, dismiss } = useToast();
  const [settledFor, setSettledFor] = useState(null); // user whose guest answers + invite code were handled
  const migratedFor = useRef(null); // the user whose guest answers were already handled during this visit

  // 1. Who is logged in?
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      // SIGNED_IN / PASSWORD_RECOVERY (the 6-digit code on /forgot-password signs the student in) only store the
      // session here. Nothing redirects: /forgot-password is outside GuestRoute and ProtectedRoute, so the student
      // stays on step 3 until the new password is saved.
      setSession(newSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  // 2. Load their profile whenever the user changes
  const userId = session?.user?.id;
  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setProfileState(PROFILE_STATE.ready); // nobody signed in: the logged-out view is the right one
      return;
    }
    let cancelled = false;
    setProfileState(PROFILE_STATE.loading);
    (async () => {
      let result = await fetchProfile(userId);
      let state = classifyProfileResult(result);
      // No row is a state, not a failure. Try to put it back from the session we already hold and
      // look again. If the account itself is gone, this is where we find that out.
      if (state === PROFILE_STATE.missing) {
        const healed = await ensureProfile();
        if (healed.data) {
          result = { data: healed.data, error: null };
          state = PROFILE_STATE.ready;
        } else {
          result = { data: null, error: healed.error };
          state = PROFILE_STATE.missing;
        }
      }
      if (cancelled) return;
      setProfile(state === PROFILE_STATE.ready ? result.data : null);
      setProfileState(state);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, profileNonce]);

  // 2b. Answers solved as a guest (/try) are saved to the account once the profile has loaded.
  //     This also covers a first login after signup when email confirmation delayed the session.
  //     The save only runs while guest answers exist on this device, and it never adds the same answer twice.
  const profileId = profile?.id;
  useEffect(() => {
    if (!userId || profileId !== userId || migratedFor.current === userId) return;
    migratedFor.current = userId;
    const current = profile;
    (async () => {
      const { saved, error } = await migrateGuestAnswers(userId);
      if (saved > 0) {
        setAnswersVersion((n) => n + 1); // dashboard and revision reload their numbers
        show(`Your ${saved} ${saved === 1 ? "answer was" : "answers were"} saved`);
      } else if (error) {
        show("We couldn't save your practice answers yet. We'll try again next time you open Pasty.", "error");
      }
      // Invite code: send the saved one (if any), and give everybody who has no code of their own one.
      // An invalid code never blocks anything: it only shows a gentle message.
      try {
        const code = readStoredRef();
        if (code || !current.referral_code) {
          const { data, error: refError } = await supabase.rpc("set_my_referral", { p_referred_by: code });
          if (!refError && data) {
            clearStoredRef();
            setProfile((p) => (p ? { ...p, referral_code: data.referral_code ?? p.referral_code, referred_by: data.referred_by ?? p.referred_by } : p));
            if (code && data.referral_valid === false) {
              setTimeout(() => show("That invite code couldn't be used, but your account is ready. · كود الدعوة مش صالح، بس حسابك جاهز"), saved > 0 ? 3400 : 0);
            }
          }
        }
      } catch {
        /* never blocks anything */
      }
      setSettledFor(userId);
    })();
  }, [userId, profileId, show]);

  // Reload the profile when the student returns to the tab, so a plan the admin just activated
  // shows up without logging out. Quiet: the page does not flash.
  useEffect(() => {
    if (!userId) return;
    let last = 0;
    const onVisible = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 30000) return;
      last = Date.now();
      fetchProfile(userId).then((result) => {
        const state = classifyProfileResult(result);
        if (state === PROFILE_STATE.ready) setProfile(result.data);
        else {
          // The row went away while the tab was open (an admin deleted the account, say).
          setProfile(null);
          setProfileState(state);
        }
      });
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [userId]);

  // The plan can end while the app is open: re-check at the exact moment it expires
  const expiresAt = profile?.subscription_expires_at;
  useEffect(() => {
    if (!expiresAt) return;
    const wait = new Date(expiresAt).getTime() - Date.now();
    if (wait <= 0) return;
    // setTimeout cannot wait longer than about 24 days, so long waits are checked in steps
    const t = setTimeout(() => tick((n) => n + 1), Math.min(wait + 500, 2147483000));
    return () => clearTimeout(t);
  }, [expiresAt]);

  const plan = planOf(profile);
  const value = {
    session,
    user: session?.user ?? null,
    profile,
    board: profile?.board ?? null,
    isAdmin: Boolean(profile?.is_admin),
    isPro: Boolean(profile?.is_admin) || plan.active,
    plan,
    isExpired: !profile?.is_admin && plan.state === "expired",
    loading,
    profileState,
    profileLoading: Boolean(userId) && profileState === PROFILE_STATE.loading,
    retryProfile: () => setProfileNonce((n) => n + 1),
    guestSettled: settledFor === userId && Boolean(userId),
    answersVersion,
    signOut: () => supabase.auth.signOut(),
    patchProfile: (patch) => setProfile((p) => (p ? { ...p, ...patch } : p)),
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
      <Toast toast={toast} onClose={dismiss} />
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
