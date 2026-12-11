import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";

// Reads the maintenance switch (public.site_settings, row id = 1).
// If it cannot be read (offline, table not created yet) the site stays OPEN: nobody is locked out by mistake.
export async function fetchMaintenance() {
  const { data, error } = await supabase.from("site_settings").select("maintenance_mode").eq("id", 1).maybeSingle();
  if (error || !data) return null;
  return Boolean(data.maintenance_mode);
}

export async function setMaintenance(on) {
  const { data, error } = await supabase
    .from("site_settings")
    .update({ maintenance_mode: on, updated_at: new Date().toISOString() })
    .eq("id", 1)
    .select("maintenance_mode");
  if (error) throw error;
  if (!data?.length) throw new Error("Not allowed, or the site_settings table is missing (run the SQL migration).");
  return Boolean(data[0].maintenance_mode);
}

// Current state; re-checked every 30 s and when the tab comes back, so students see it quickly.
export function useMaintenance() {
  const [on, setOn] = useState(false);
  const check = useCallback(async () => {
    const v = await fetchMaintenance();
    if (v !== null) setOn(v);
  }, []);
  useEffect(() => {
    check();
    const t = setInterval(check, 30000);
    const onVis = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [check]);
  return [on, setOn];
}
