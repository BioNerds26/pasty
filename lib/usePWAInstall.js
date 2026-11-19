import { useCallback, useEffect, useState } from "react";

// "Install Pasty as an app" support.
//
// Chrome and Android fire a `beforeinstallprompt` event once, early, so it is caught here at the top of the
// file (main.jsx imports this file first thing) and kept until the student taps Install on the Profile page.
// iPhones never fire it: there the only way is Share -> Add to Home Screen, so we show those steps instead.

let deferredPrompt = null;
let justInstalled = false;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // we show our own button, on the Profile page only
    deferredPrompt = event;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    justInstalled = true;
    notify();
  });
}

// True when Pasty is already running as an installed app (home-screen icon)
export function isStandalone() {
  if (typeof window === "undefined") return false;
  try {
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  } catch {
    return false;
  }
}

function userAgent() {
  return typeof navigator === "undefined" ? "" : navigator.userAgent || "";
}

// iPhone / iPad (iPadOS pretends to be a Mac, so also look for a touch screen)
export function isIOS() {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(userAgent()) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

// Safari itself, not Chrome / Firefox / Edge / Opera running on iOS
export function isIOSSafari() {
  return isIOS() && /safari/i.test(userAgent()) && !/crios|fxios|edgios|opios|mercury/i.test(userAgent());
}

export function usePWAInstall() {
  const [, rerender] = useState(0);

  useEffect(() => {
    const fn = () => rerender((n) => n + 1);
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, []);

  const install = useCallback(async () => {
    if (!deferredPrompt) return "unavailable";
    const prompt = deferredPrompt;
    deferredPrompt = null; // an install prompt can only be used once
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
    installed: justInstalled || isStandalone(), // hide the card when true
    canPrompt: Boolean(deferredPrompt),         // Chrome / Android: show the Install button
    iosSafari: isIOSSafari(),                   // show "Share -> Add to Home Screen"
    ios: isIOS(),
    install,
  };
}
