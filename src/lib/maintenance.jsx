import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase } from "./supabase";

// Site switches, all on one row (public.site_settings, id = 1):
//   maintenance_mode: closes the site to students (admins still get in)
//   pilot_mode:       hides the price and the subscribe call to action from every student
// If the row cannot be read (offline, table not created yet) both stay OFF: nobody is locked out,
// and nobody loses the price they are used to seeing, by mistake.

export const SITE_FLAGS_DEFAULT = { maintenance: false, pilot: false };

export async function fetchSiteFlags() {
  const { data, error } = await supabase
    .from("site_settings")
    .select("maintenance_mode, pilot_mode")
    .eq("id", 1)
    .maybeSingle();
  if (error || !data) return null;
  return { maintenance: Boolean(data.maintenance_mode), pilot: Boolean(data.pilot_mode) };
}

// Kept for callers that only want the maintenance switch.
export async function fetchMaintenance() {
  const flags = await fetchSiteFlags();
  return flags ? flags.maintenance : null;
}

async function writeFlag(column, on) {
  const { data, error } = await supabase
    .from("site_settings")
    .update({ [column]: on, updated_at: new Date().toISOString() })
    .eq("id", 1)
    .select(column);
  if (error) throw error;
  if (!data?.length) throw new Error("Not allowed, or the site_settings table is missing (run the SQL migration).");
  return Boolean(data[0][column]);
}

export const setMaintenance = (on) => writeFlag("maintenance_mode", on);
export const setPilot = (on) => writeFlag("pilot_mode", on);

const SiteFlagsContext = createContext({ ...SITE_FLAGS_DEFAULT, loading: true, refresh: async () => {} });

// One read for the whole app, re-checked every 30 s and when the tab comes back, so a switch
// flipped in the admin panel lands on the next tick without anyone reloading.
export function SiteFlagsProvider({ children }) {
  const [flags, setFlags] = useState({ ...SITE_FLAGS_DEFAULT, loading: true });

  const check = useCallback(async () => {
    const next = await fetchSiteFlags();
    setFlags((current) => ({ ...(next ?? current), loading: false }));
  }, []);

  useEffect(() => {
    check();
    const timer = setInterval(check, 30000);
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [check]);

  return <SiteFlagsContext.Provider value={{ ...flags, refresh: check }}>{children}</SiteFlagsContext.Provider>;
}

export const useSiteFlags = () => useContext(SiteFlagsContext);

// true while the pilot is on: no price, no subscribe call to action, anywhere a student can see one.
export const usePilot = () => useContext(SiteFlagsContext).pilot;

export function useMaintenance() {
  const { maintenance, refresh } = useSiteFlags();
  return [maintenance, refresh];
}
