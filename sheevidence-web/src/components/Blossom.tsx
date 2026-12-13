import { useId } from "react";

// The brand mark: a small sprout in a meadow under a soft morning sun (by night: under the moon).
// Colours come from CSS variables in index.css, so the mark follows the day/night theme.
// (File keeps its old name so existing imports keep working.)
export default function Blossom({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: "var(--logo-sky-top)" }} />
          <stop offset="100%" style={{ stopColor: "var(--logo-sky-low)" }} />
        </linearGradient>
        <radialGradient id={`${id}-sun`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" style={{ stopColor: "var(--logo-sun-in)" }} />
          <stop offset="100%" style={{ stopColor: "var(--logo-sun-out)" }} />
        </radialGradient>
        <clipPath id={`${id}-clip`}>
          <circle cx="50" cy="50" r="46" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-clip)`}>
        <rect width="100" height="100" fill={`url(#${id}-sky)`} />
        <circle className="mark-sun" cx="70" cy="32" r="13" fill={`url(#${id}-sun)`} />
        <path d="M0 72 C 25 62 55 66 100 60 L100 100 L0 100 Z" style={{ fill: "var(--logo-hill-far)" }} />
        <path d="M0 82 C 30 74 65 80 100 74 L100 100 L0 100 Z" style={{ fill: "var(--logo-hill-near)" }} />
        <g className="mark-sprout">
          <path d="M44 84 C 44 72 45 64 46 56" strokeWidth="3.2" fill="none" strokeLinecap="round" style={{ stroke: "var(--logo-stem)" }} />
          <path d="M46 62 C 34 60 28 50 30 44 C 40 44 46 52 46 62 Z" fill="#3e9172" />
          <path d="M46 58 C 54 50 64 50 68 54 C 64 62 54 64 46 58 Z" fill="#5ea88a" />
        </g>
      </g>
      <circle cx="50" cy="50" r="46" fill="none" strokeOpacity="0.3" strokeWidth="2" style={{ stroke: "var(--logo-stem)" }} />
    </svg>
  );
}