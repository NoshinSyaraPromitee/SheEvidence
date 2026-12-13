import { Alignment, Fit, Layout, RuntimeLoader, useRive } from "@rive-app/react-canvas";
import riveWasmUrl from "@rive-app/canvas/rive.wasm?url";
import { useEffect, useState } from "react";
import { useT } from "../lib/i18n";

// Load the Rive runtime from our own site, not a CDN (privacy + works offline).
RuntimeLoader.setWasmUrl(riveWasmUrl);

const SRC = "/glowing%20girl.riv";
const CREDIT_URL = "https://rive.app/marketplace/4125-8521-glowing-girl-levitation/";

function prefersReducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function GlowingGirl() {
  const { RiveComponent } = useRive({
    src: SRC,
    stateMachines: "State Machine 1",
    autoplay: !prefersReducedMotion(),
    layout: new Layout({ fit: Fit.Cover, alignment: Alignment.Center }),
  });
  return <RiveComponent aria-hidden="true" className="h-full w-full" />;
}

/** The glowing-girl animation in a soft, rounded frame. Used by every loading state in the app. */
function RiveFrame({ className = "" }: { className?: string }) {
  return (
    <div
      className={`aspect-video overflow-hidden rounded-[22px] bg-night ring-4 ring-white shadow-[0_22px_50px_-22px_rgb(30_70_55/0.55)] ${className}`}
    >
      <GlowingGirl />
    </div>
  );
}

// CC BY licence: the animation must be credited wherever it is shown.
export function AnimationCredit({ className = "" }: { className?: string }) {
  return (
    <span className={className} dir="ltr">
      Animation:{" "}
      <a href={CREDIT_URL} target="_blank" rel="noopener noreferrer" className="underline hover:text-violet-700">
        Glowing Girl Levitation
      </a>{" "}
      by gouthamravisankar (CC BY)
    </span>
  );
}

/** Loading state for a page, a panel or an action (compact = smaller, for inside a card).
 *  Waits 250 ms so fast loads don't flash. */
export default function Loading({ label, compact = false }: { label?: string; compact?: boolean }) {
  const { t } = useT();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setShow(true), 250);
    return () => clearTimeout(id);
  }, []);
  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center gap-3 ${compact ? "py-3" : "py-10"}`}>
      {show && <RiveFrame className={compact ? "w-48 rounded-2xl ring-2" : "w-full max-w-sm"} />}
      <p className="rounded-full bg-white px-4 py-1 text-sm font-medium text-slate-700 backdrop-blur-sm">{label ?? t("loading")}</p>
    </div>
  );
}

/** Full-screen loading state: app start-up, checking sign-in and AI processing. The meadow stays visible behind it. */
export function Splash({ label }: { label?: string }) {
  const { t } = useT();
  return (
    <div role="status" aria-live="polite" className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-white/50 px-6 backdrop-blur-md">
      <RiveFrame className="w-full max-w-xl" />
      <p className="rounded-full bg-white px-5 py-2 text-lg font-semibold text-violet-900 shadow-sm backdrop-blur-sm">{label ?? t("loading")}</p>
    </div>
  );
}