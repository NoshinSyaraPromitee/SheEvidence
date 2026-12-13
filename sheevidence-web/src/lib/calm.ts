import { useEffect } from "react";

// "Calm" goes from 0 to 1 as the user moves through a record. It sets --calm on <html>,
// and the meadow's morning sun grows a little warmer and brighter (see components/Meadow.tsx).
export function setCalm(value: number) {
  const calm = Math.min(1, Math.max(0, value));
  document.documentElement.style.setProperty("--calm", calm.toFixed(3));
}

/** Set how warm the morning light is while this page is open. Goes back to 0 when the page closes. */
export function useCalm(value: number) {
  useEffect(() => {
    setCalm(value);
  }, [value]);
  useEffect(() => () => setCalm(0), []);
}