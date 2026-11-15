import { createContext, useContext, useEffect, useState } from "react";
import { planOf } from "./plan";
import { supabase } from "./supabase";

const AuthContext = createContext({
  session: null,
  user: null,
  profile: null, // { id, full_name, username, school, school_year, board, ... }
  isAdmin: false, // true only when profiles.is_admin is set
  isPro: false, // Pro (or admin): everything unlocked
  board: null, // "cambridge_0610" or "edexcel_4bi1": the student's locked exam board
  loading: true, // true until we know whether someone is logged in
  profileLoading: false,
  signOut: async () => {},
});

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState(false);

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
    supabase
      .from("profiles")
      .select(
        "id, full_name, role, username, school, school_year, phone, parent_phone, target_grade, board, is_admin, subscription_tier, subscription_expires_at"
      )
      .eq("id", userId)
      .single()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setProfileError(true);
        else setProfile(data);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const value = {
    session,
    user: session?.user ?? null,
    profile,
    board: profile?.board ?? null,
    isAdmin: Boolean(profile?.is_admin),
    isPro: Boolean(profile?.is_admin) || planOf(profile).active,
    loading,
    profileLoading: Boolean(userId) && !profile && !profileError,
    signOut: () => supabase.auth.signOut(),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
