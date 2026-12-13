import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import App from "./App";
import { AuthProvider } from "./lib/auth";
import { I18nProvider } from "./lib/i18n";
import { SafetyProvider } from "./lib/safety";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <I18nProvider>
        <SafetyProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </SafetyProvider>
      </I18nProvider>
    </BrowserRouter>
  </StrictMode>,
);
