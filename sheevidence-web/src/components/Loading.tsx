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

function GlowingGirl({ fit }: { fit: Fit }) {
  const { RiveComponent } = useRive({
    src: SRC,
    stateMachines: "State Machine 1",
    autoplay: !prefersReducedMotion(),
    layout: new Layout({ fit, alignment: Alignment.Center }),
  });
  return <RiveComponent aria-hidden="true" className="h-full w-full" />;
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

/** Inline loading state for a page or panel. Waits 250 ms so fast loads don't flash. */
export default function Loading({ label }: { label?: string }) {
  const { t } = useT();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setShow(true), 250);
    return () => clearTimeout(id);
  }, []);
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-3 py-10">
      {show && (
        <div className="aspect-video w-full max-w-sm overflow-hidden rounded-[22px] bg-night ring-1 ring-violet-300/40 shadow-[0_0_48px_-12px_rgb(220_246_72/0.45)]">
          <GlowingGirl fit={Fit.Cover} />
        </div>
      )}
      <p className="text-sm text-slate-500">{label ?? t("loading")}</p>
    </div>
  );
}

/** Full-screen loading state: app start-up and AI processing. */
export function Splash({ label }: { label?: string }) {
  const { t } = useT();
  return (
    <div role="status" aria-live="polite" className="fixed inset-0 z-[60] bg-night">
      <GlowingGirl fit={Fit.Cover} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 bg-linear-to-t from-night/90 to-transparent px-4 pt-16 pb-6 text-center">
        <p className="text-lg font-semibold text-violet-800 [text-shadow:0_0_18px_rgb(232_251_87/0.6)]">{label ?? t("loading")}</p>
        <AnimationCredit className="pointer-events-auto text-[11px] text-slate-500" />
      </div>
    </div>
  );
}