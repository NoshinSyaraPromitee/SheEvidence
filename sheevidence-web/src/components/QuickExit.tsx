import { useEffect } from "react";
import { QUICK_EXIT_URL } from "../lib/config";
import { useT } from "../lib/i18n";

export function quickExit() {
  try {
    sessionStorage.clear();
  } catch {
    /* ignore */
  }
  // replace() so the Back button does not return here
  window.location.replace(QUICK_EXIT_URL);
}

export default function QuickExit() {
  const { t } = useT();

  // Press Escape twice within 1 second to leave.
  useEffect(() => {
    let last = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const n = Date.now();
      if (n - last < 1000) quickExit();
      last = n;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <button
      type="button"
      onClick={quickExit}
      className="fixed right-3 bottom-3 z-50 rounded-full bg-red-600 px-5 py-3 text-sm font-semibold text-white shadow-lg hover:bg-red-700 sm:top-3 sm:bottom-auto print:hidden"
      aria-label={`${t("quickExit")} (Esc Esc)`}
      title="Esc Esc"
    >
      ✕ {t("quickExit")}
    </button>
  );
}