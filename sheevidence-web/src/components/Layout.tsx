import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { USE_MOCK } from "../lib/config";
import { useT } from "../lib/i18n";
import { useSafety } from "../lib/safety";
import LockScreen from "./LockScreen";
import QuickExit from "./QuickExit";

export default function Layout() {
  const { t, lang, setLang } = useT();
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
    `rounded-lg px-3 py-2 text-sm font-medium ${
      isActive ? "bg-violet-100 text-violet-900" : "text-slate-700 hover:bg-slate-100"
    }`;

  return (
    <div className="flex min-h-dvh flex-col">
      {settings.showQuickExit && <QuickExit />}
      {USE_MOCK && (
        <div className="bg-amber-100 px-4 py-1.5 text-center text-xs text-amber-900 print:hidden">
          {t("demoBanner")}
        </div>
      )}
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 px-4 py-3 sm:pr-40">
          <span className="mr-2 text-lg font-bold text-violet-800">{settings.discreet ? "Notes" : t("appName")}</span>
          {user && (
            <nav className="flex flex-wrap gap-1" aria-label="Main">
              <NavLink to="/incidents" className={link}>{t("incidents")}</NavLink>
              <NavLink to="/patterns" className={link}>{t("patterns")}</NavLink>
              <NavLink to="/scam-check" className={link}>{t("scamCheck")}</NavLink>
              <NavLink to="/community" className={link}>{t("community")}</NavLink>
              <NavLink to="/resources" className={link}>{t("resources")}</NavLink>
              <NavLink to="/safety" className={link}>{t("safety")}</NavLink>
            </nav>
          )}
          <div className="ml-auto flex items-center gap-2">
            {user && settings.lockEnabled && settings.pinHash && (
              <button type="button" className="btn-ghost px-3 py-1.5" onClick={lock}>🔒 {t("lockNow")}</button>
            )}
            <button
              type="button"
              className="btn-ghost px-3 py-1.5"
              onClick={() => setLang(lang === "en" ? "bn" : "en")}
              aria-label="Switch language"
            >
              {lang === "en" ? "বাংলা" : "English"}
            </button>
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
      </header>
      {user && due > 0 && (
        <div className="bg-sky-50 px-4 py-2 text-center text-sm text-sky-900 print:hidden">
          {t("dueNotes").replace("{n}", String(due))}{" "}
          <Link to="/incidents" className="underline">{t("open")}</Link>
        </div>
      )}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-24 sm:pb-6">
        <Outlet />
      </main>
      <footer className="py-4 text-center text-xs text-slate-500 print:hidden">{t("footer")}</footer>
    </div>
  );
}
