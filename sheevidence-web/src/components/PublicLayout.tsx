import { Outlet } from "react-router";
import { useT } from "../lib/i18n";

// For links opened by other people (share viewers, witnesses): no nav, no vault access.
export default function PublicLayout() {
  const { t, lang, setLang } = useT();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center px-4 py-3">
          <span className="text-lg font-bold text-slate-800">Notes</span>
          <button type="button" className="btn-ghost ml-auto px-3 py-1.5" onClick={() => setLang(lang === "en" ? "bn" : "en")}>
            {lang === "en" ? "বাংলা" : "English"}
          </button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        <Outlet />
      </main>
      <footer className="py-4 text-center text-xs text-slate-500">{t("publicFooter")}</footer>
    </div>
  );
}
