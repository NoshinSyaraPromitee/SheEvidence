import OfflineBanner from "./OfflineBanner";
import { Outlet } from "react-router";
import { useT } from "../lib/i18n";
import Blossom from "./Blossom";
import LanguageSelect from "./LanguageSelect";

// For links opened by other people (share viewers, witnesses): no nav, no vault access.
export default function PublicLayout() {
  const { t } = useT();
  return (
    <div className="flex min-h-dvh flex-col">
      <OfflineBanner />
      <header className="rounded-b-[28px] border-b border-violet-100 bg-white">
        <div className="mx-auto flex max-w-3xl items-center px-4 py-3">
          <span className="flex items-center gap-2 text-xl font-bold text-violet-900"><Blossom className="h-8 w-8" />Notes</span>
          <div className="ms-auto"><LanguageSelect /></div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        <Outlet />
      </main>
      <footer className="py-4 text-center text-xs text-slate-500">{t("publicFooter")}</footer>
    </div>
  );
}
