import { useEffect, useState } from "react";
import { useUi } from "../lib/uiText";

/** Shows a thin bar while the device has no internet. */
export default function OfflineBanner() {
  const ui = useUi();
  const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && navigator.onLine === false);
  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  if (!offline) return null;
  return (
    <div role="status" className="sticky top-0 z-50 bg-amber-100 px-4 py-2 text-center text-sm font-medium text-amber-900 print:hidden">
      {ui("offlineBanner")}
    </div>
  );
}