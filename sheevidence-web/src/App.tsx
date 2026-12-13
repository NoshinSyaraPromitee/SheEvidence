import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router";
import Layout from "./components/Layout";
import PublicLayout from "./components/PublicLayout";
import { useAuth } from "./lib/auth";
import { useEffect, useState } from "react";
import { Splash } from "./components/Loading";
import Community from "./pages/Community";
import Graph from "./pages/Graph";
import IncidentDetail from "./pages/IncidentDetail";
import Incidents from "./pages/Incidents";
import Login from "./pages/Login";
import OcrReview from "./pages/OcrReview";
import Passport from "./pages/Passport";
import Patterns from "./pages/Patterns";
import Report from "./pages/Report";
import Resources from "./pages/Resources";
import SafetySettings from "./pages/SafetySettings";
import ScamCheck from "./pages/ScamCheck";
import Share from "./pages/Share";
import ShareView from "./pages/ShareView";
import Timeline from "./pages/Timeline";
import Verify from "./pages/Verify";
import WitnessSubmit from "./pages/WitnessSubmit";

function Protected({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  if (!ready) return <Splash />;
  return user ? <>{children}</> : <Navigate to="/login" replace />;
}

const p = (el: ReactNode) => <Protected>{el}</Protected>;

export default function App() {
  // Show the glowing-girl splash once per browser session while the app starts.
  const [intro, setIntro] = useState(() => {
    try {
      return !sessionStorage.getItem("notes-intro");
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (!intro) return;
    const id = setTimeout(() => {
      try {
        sessionStorage.setItem("notes-intro", "1");
      } catch {
        /* ignore */
      }
      setIntro(false);
    }, 2200);
    return () => clearTimeout(id);
  }, [intro]);
  if (intro) return <Splash />;

  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/s/:token" element={<ShareView />} />
        <Route path="/w/:token" element={<WitnessSubmit />} />
        <Route path="/verify" element={<Verify />} />
      </Route>
      <Route element={<Layout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/incidents" element={p(<Incidents />)} />
        <Route path="/incidents/:id" element={p(<IncidentDetail />)} />
        <Route path="/incidents/:id/ocr" element={p(<OcrReview />)} />
        <Route path="/incidents/:id/timeline" element={p(<Timeline />)} />
        <Route path="/incidents/:id/report" element={p(<Report />)} />
        <Route path="/incidents/:id/passport" element={p(<Passport />)} />
        <Route path="/incidents/:id/share" element={p(<Share />)} />
        <Route path="/incidents/:id/graph" element={p(<Graph />)} />
        <Route path="/patterns" element={p(<Patterns />)} />
        <Route path="/scam-check" element={p(<ScamCheck />)} />
        <Route path="/community" element={p(<Community />)} />
        <Route path="/resources" element={p(<Resources />)} />
        <Route path="/safety" element={p(<SafetySettings />)} />
        <Route path="*" element={<Navigate to="/incidents" replace />} />
      </Route>
    </Routes>
  );
}
