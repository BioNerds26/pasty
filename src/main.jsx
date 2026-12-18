import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

// Imported first on purpose: it starts listening for the browser's "install this app" event,
// which can fire before any page has finished loading.
import "./lib/usePWAInstall";
import App from "./App";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./components/ThemeProvider";
import { AuthProvider } from "./lib/auth";
import { SiteFlagsProvider } from "./lib/maintenance";
import { ParentInviteProvider } from "./lib/parentInvite";
import { UpgradeProvider } from "./lib/upgrade";
import { installTapFeedback } from "./lib/pressFeedback";
import "./index.css";

// One listener for every surface marked .tap: the depress is CSS, the haptic is this.
installTapFeedback();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <ThemeProvider defaultTheme="light">
          <AuthProvider>
            <SiteFlagsProvider>
              <ParentInviteProvider>
                <UpgradeProvider>
                  <App />
                </UpgradeProvider>
              </ParentInviteProvider>
            </SiteFlagsProvider>
          </AuthProvider>
        </ThemeProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>
);

// Offline support: only in the real (production) site, never while developing.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    // updateViaCache: "none" matters as much as the worker itself: without it the browser may
    // serve sw.js from its HTTP cache for up to 24 hours, so a new worker is never even seen.
    navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {
      // Not critical: Pasty simply works without the offline cache.
    });
  });
  // A tab that stays open across a deploy asks for a new worker when it comes back to the
  // foreground, so the next page load inside it is the deployed build rather than the one it
  // started with. Nothing here reloads the page under the student: an answer in progress is worth
  // more than an instant update.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    navigator.serviceWorker
      .getRegistration()
      .then((registration) => registration?.update())
      .catch(() => {});
  });
}
