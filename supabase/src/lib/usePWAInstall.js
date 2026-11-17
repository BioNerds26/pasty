import { useCallback, useEffect, useState } from "react";

// "Install Pasty as an app" support.
// Chrome and Android fire a `beforeinstallprompt` event once, early, so it is caught here (main.jsx imports this
// file first thing) and kept until the student taps Install on the Profile page. iPhones never fire it:
// there the only way is Share -> Add to Home Screen, so we show those steps instead.

let deferred = null;
let installedFlag = false;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // we show our own button, on the Profile page only
    deferred = e;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    installedFlag = true;
    notify();
  });
}

export function isStandalone() {
  if (typeof window === "undefined") return false;
  try {
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  } catch {
    return false;
  }
}

export function isIOS() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  // iPadOS pretends to be a Mac, so also look for a touch screen
  return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function usePWAInstall() {
  const [, tick] = useState(0);
  useEffect(() => {
    const fn = () => tick((n) => n + 1);
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, []);

  const install = useCallback(async () => {
    if (!deferred) return "unavailable";
    const prompt = deferred;
    deferred = null; // an install prompt can only be used once
    notify();
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      return choice?.outcome === "accepted" ? "accepted" : "dismissed";
    } catch {
      return "unavailable";
    }
  }, []);

  return {
    standalone: installedFlag || isStandalone(),
    canPrompt: Boolean(deferred),
    ios: isIOS(),
    install,
  };
}
