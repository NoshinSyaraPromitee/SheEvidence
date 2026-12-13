import Sky from "./components/Sky";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import App from "./App";
import Starfield from "./components/Starfield";
import { AuthProvider } from "./lib/auth";
import { I18nProvider } from "./lib/i18n";
import { SafetyProvider } from "./lib/safety";
import "@fontsource/tinos/400.css";
import "@fontsource/tinos/700.css";
import "@fontsource/noto-nastaliq-urdu/400.css";
import "@fontsource/noto-nastaliq-urdu/700.css";
import "@fontsource/noto-sans-bengali/400.css";
import "@fontsource/noto-sans-bengali/700.css";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Sky />
    <Starfield />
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