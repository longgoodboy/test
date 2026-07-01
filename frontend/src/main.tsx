import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import { App } from "./app/App";
import { AuthProvider } from "./auth/AuthContext";
import { InAppNotification } from "./features/notifications/InAppNotification";
import { OnboardingProvider } from "./features/onboarding";
import "./i18n";
import { ThemeProvider } from "./theme/ThemeProvider";
import "./styles.css";

const originalConsoleWarn = console.warn.bind(console);
console.warn = (...args: unknown[]) => {
  const [firstArg = ""] = args;
  const message = typeof firstArg === "string" ? firstArg : "";
  if (message.includes("Clock: This module has been deprecated. Please use THREE.Timer instead.")) {
    return;
  }
  originalConsoleWarn(...args);
};

createRoot(document.getElementById("root")!).render(
  <ThemeProvider>
    <BrowserRouter>
      <AuthProvider>
        <OnboardingProvider>
          <App />
        </OnboardingProvider>
        <Analytics />
        <InAppNotification />
      </AuthProvider>
    </BrowserRouter>
  </ThemeProvider>,
);
