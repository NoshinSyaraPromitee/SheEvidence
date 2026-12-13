import { useEffect } from "react";

// "Calm" goes from 0 (night sky) to 1 (soft pastel morning) as the user moves through a record.
// It sets --calm on <html> (the sky fades smoothly) and data-mood (night / dawn / day colours).
export type Mood = "night" | "dawn" | "day";

export function moodFor(calm: number): Mood {
  return calm >= 0.8 ? "day" : calm >= 0.3 ? "dawn" : "night";
}

export function setCalm(value: number) {
  const calm = Math.min(1, Math.max(0, value));
  const root = document.documentElement;
  root.style.setProperty("--calm", calm.toFixed(3));
  root.dataset.mood = moodFor(calm);
}

/** Set how calm the app looks while this page is open. Goes back to night when the page closes. */
export function useCalm(value: number) {
  useEffect(() => {
    setCalm(value);
  }, [value]);
  useEffect(() => () => setCalm(0), []);
}