import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { USE_MOCK } from "../lib/config";
import { useT } from "../lib/i18n";
import { useSafety } from "../lib/safety";
import Blossom from "./Blossom";
import LanguageSelect from "./LanguageSelect";
import LockScreen from "./LockScreen";
import QuickExit from "./QuickExit";

export default function Layout() {
  const { t } = useT();
  const { user, signOut } = useAuth();
  const { settings, locked, lock, notify } = useSafety();
  const nav = useNavigate();
  const [due, setDue] = useState(0);

  // Follow-up reminders: a neutral count only, never the record itself.
  useEffect(() => {
    if (!user || locked) return;
    api
      .countDueFollowUps()
      .then((n) => {
        setDue(n);
        if (n > 0 && !sessionStorage.getItem("notes-reminded")) {
          sessionStorage.setItem("notes-reminded", "1");
          notify();
        }
      })
      .catch(() => setDue(0));
  }, [user, locked, notify]);

  if (locked) return <LockScreen />;

  const link = ({ isActive }: { isActive: boolean }) =>
    `rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
      isActive ? "bg-violet-700 text-white" : "text-slate-700 hover:bg-violet-50 hover:text-violet-900"
    }`;

  return (
    <div className="flex min-h-dvh flex-col">
      {settings.showQuickExit && <QuickExit />}
      {USE_MOCK && (
        <div className="bg-violet-900 px-4 py-1.5 text-center text-xs text-violet-50 print:hidden">
          {t("demoBanner")}
        </div>
      )}
      <header className="rounded-b-[28px] border-b border-violet-100 bg-white shadow-[0_12px_30px_-24px_rgb(94_22_56/0.6)] print:hidden">
        <div className="mx-auto max-w-5xl px-4 py-3">
          <div className="flex flex-wrap items-center gap-2 sm:pe-36">
            <Link to="/incidents" className="me-2 flex items-center gap-2 rounded-full">
              <Blossom className="h-9 w-9" />
              <span className="text-xl font-bold text-violet-900">{settings.discreet ? "Notes" : t("appName")}</span>
            </Link>
            <div className="ms-auto flex items-center gap-2">
              {user && settings.lockEnabled && settings.pinHash && (
                <button type="button" className="btn-ghost px-3 py-1.5" onClick={lock}>🔒 {t("lockNow")}</button>
              )}
              <LanguageSelect />
              {user && (
                <button
                  type="button"
                  className="btn-ghost px-3 py-1.5"
                  onClick={async () => {
                    await signOut();
                    nav("/login", { replace: true });
                  }}
                >
                  {t("signOut")}
                </button>
              )}
            </div>
          </div>
          {user && (
            <nav className="mt-2 flex flex-wrap gap-1" aria-label="Main">
              <NavLink to="/incidents" className={link}>{t("incidents")}</NavLink>
              <NavLink to="/patterns" className={link}>{t("patterns")}</NavLink>
              <NavLink to="/scam-check" className={link}>{t("scamCheck")}</NavLink>
              <NavLink to="/community" className={link}>{t("community")}</NavLink>
              <NavLink to="/resources" className={link}>{t("resources")}</NavLink>
              <NavLink to="/safety" className={link}>{t("safety")}</NavLink>
            </nav>
          )}
        </div>
      </header>
      {user && due > 0 && (
        <div className="mx-auto mt-4 w-full max-w-5xl px-4 print:hidden"><p className="rounded-full bg-violet-100 px-4 py-2 text-center text-sm text-violet-900">
          {t("dueNotes").replace("{n}", String(due))}{" "}
          <Link to="/incidents" className="font-semibold underline">{t("open")}</Link>
        </p></div>
      )}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 pb-28 sm:pb-10">
        <Outlet />
      </main>
      <footer className="py-4 text-center text-xs text-slate-500 print:hidden">{t("footer")}</footer>
    </div>
  );
}
