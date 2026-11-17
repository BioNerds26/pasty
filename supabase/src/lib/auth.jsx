import { createContext, useContext, useEffect, useState } from "react";
import { planOf } from "./plan";
import { supabase } from "./supabase";

const BASE_COLUMNS =
  "id, full_name, role, username, school, school_year, phone, parent_phone, target_grade, board, is_admin, subscription_tier, subscription_expires_at";
// Newer columns come from SQL files the site owner runs separately (profile-settings.sql, growth-funnel.sql).
// If one of them is missing, fall back to fewer columns so nobody is ever locked out of the site.
const COLUMN_SETS = [
  `${BASE_COLUMNS}, practice_layout, referral_code, referred_by, has_completed_challenge`,
  `${BASE_COLUMNS}, practice_layout`,
  BASE_COLUMNS,
];

async function fetchProfile(userId) {
  let res;
  for (const columns of COLUMN_SETS) {
    res = await supabase.from("profiles").select(columns).eq("id", userId).single();
    if (!res.error || !/column|schema cache|does not exist/i.test(res.error.message || "")) break;
  }
  return res;
}

const AuthContext = createContext({
  session: null,
  user: null,
  profile: null, // { id, full_name, username, school, school_year, board, ... }
  isAdmin: false, // true only when profiles.is_admin is set
  isPro: false, // Pro (or admin): everything unlocked
  plan: { state: "free", active: false, expires: null }, // "pro" | "expired" | "free"
  isExpired: false, // was Pro, the end date has passed: treated as free, asked to renew
  board: null, // "cambridge_0610" or "edexcel_4bi1": the student's locked exam board
  loading: true, // true until we know whether someone is logged in
  profileLoading: false,
  signOut: async () => {},
  patchProfile: () => {}, // update the loaded profile after the student saves changes
});

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState(false);
  const [, tick] = useState(0); // bumped to re-check the plan when it runs out, or when the tab comes back

  // 1. Who is logged in?
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  // 2. Load their profile whenever the user changes
  const userId = session?.user?.id;
  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setProfileError(false);
      return;
    }
    let cancelled = false;
    setProfileError(false);
    fetchProfile(userId).then(({ data, error }) => {
      if (cancelled) return;
      if (error) setProfileError(true);
      else setProfile(data);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Reload the profile when the student returns to the tab, so a plan the admin just activated
  // shows up without logging out. Quiet: the page does not flash.
  useEffect(() => {
    if (!userId) return;
    let last = 0;
    const onVisible = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 30000) return;
      last = Date.now();
      fetchProfile(userId).then(({ data }) => data && setProfile(data));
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
    profileLoading: Boolean(userId) && !profile && !profileError,
    signOut: () => supabase.auth.signOut(),
    patchProfile: (patch) => setProfile((p) => (p ? { ...p, ...patch } : p)),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
