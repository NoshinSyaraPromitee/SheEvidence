import { LANGS, useT, type Lang } from "../lib/i18n";

export default function LanguageSelect() {
  const { t, lang, setLang } = useT();
  return (
    <label className="relative flex items-center">
      <span className="sr-only">{t("language")}</span>
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute start-3 h-4 w-4 text-violet-700" aria-hidden="true">
        <path fill="none" stroke="currentColor" strokeWidth="1.8" d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-9 9h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" />
      </svg>
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        className="min-w-[11.5rem] appearance-none rounded-full border border-violet-200 bg-white py-1.5 ps-9 pe-8 text-sm font-semibold text-violet-900 hover:bg-violet-50 focus:ring-4 focus:ring-violet-100 focus:outline-none"
      >
        {LANGS.map((l) => (
          <option key={l.code} value={l.code} lang={l.code}>{l.label}</option>
        ))}
      </select>
      <svg viewBox="0 0 20 20" className="pointer-events-none absolute end-3 h-3.5 w-3.5 text-violet-700" aria-hidden="true">
        <path fill="currentColor" d="M5 7.5 10 12.5 15 7.5z" />
      </svg>
    </label>
  );
}
