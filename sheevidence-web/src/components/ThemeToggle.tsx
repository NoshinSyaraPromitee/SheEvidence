import { setTheme, useTheme } from "../lib/theme";
import { useUi } from "../lib/uiText";

/** Switch between the day meadow and the starry night. */
export default function ThemeToggle() {
  const ui = useUi();
  const theme = useTheme();
  const dark = theme === "dark";
  const label = dark ? ui("themeToDay") : ui("themeToNight");
  return (
    <button
      type="button"
      className="btn-ghost h-9 w-9 p-0"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={label}
      title={label}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4.2" />
            <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
          </>
        ) : (
          <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z" />
        )}
      </svg>
    </button>
  );
}