import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router";
import Layout from "./components/Layout";
import { useAuth } from "./lib/auth";
import { useT } from "./lib/i18n";
import IncidentDetail from "./pages/IncidentDetail";
import Incidents from "./pages/Incidents";
import Login from "./pages/Login";
import OcrReview from "./pages/OcrReview";
import Report from "./pages/Report";
import Resources from "./pages/Resources";
import Timeline from "./pages/Timeline";

function Protected({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const { t } = useT();
  if (!ready) return <p className="text-slate-500">{t("loading")}</p>;
  return user ? <>{children}</> : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/incidents" element={<Protected><Incidents /></Protected>} />
        <Route path="/incidents/:id" element={<Protected><IncidentDetail /></Protected>} />
        <Route path="/incidents/:id/ocr" element={<Protected><OcrReview /></Protected>} />
        <Route path="/incidents/:id/timeline" element={<Protected><Timeline /></Protected>} />
        <Route path="/incidents/:id/report" element={<Protected><Report /></Protected>} />
        <Route path="/resources" element={<Protected><Resources /></Protected>} />
        <Route path="*" element={<Navigate to="/incidents" replace />} />
      </Route>
    </Routes>
  );
}