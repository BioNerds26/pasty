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
import "./index.css";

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
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Not critical: Pasty simply works without the offline cache.
    });
  });
}
