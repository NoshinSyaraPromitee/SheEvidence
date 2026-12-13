import { useId } from "react";

// The brand mark: a crescent moon cradling a small living flame, with two sparks.
// (File keeps its old name so existing imports keep working.)
export default function Blossom({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-halo`} cx="58%" cy="46%" r="50%">
          <stop offset="0%" stopColor="#e8fb57" stopOpacity="0.45" />
          <stop offset="55%" stopColor="#b07cf0" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#b07cf0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-moon`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f3ecff" />
          <stop offset="55%" stopColor="#c7a6ff" />
          <stop offset="100%" stopColor="#7e4fd6" />
        </linearGradient>
        <linearGradient id={`${id}-flame`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#ffc23d" />
          <stop offset="55%" stopColor="#dcf648" />
          <stop offset="100%" stopColor="#f7ffb0" />
        </linearGradient>
        <mask id={`${id}-cut`}>
          <rect width="100" height="100" fill="#fff" />
          <circle cx="63" cy="40" r="27" fill="#000" />
        </mask>
        <filter id={`${id}-glow`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="3.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <circle cx="50" cy="50" r="48" fill={`url(#${id}-halo)`} />
      <circle cx="47" cy="53" r="34" fill={`url(#${id}-moon)`} mask={`url(#${id}-cut)`} />

      <g filter={`url(#${id}-glow)`}>
        <path
          className="mark-flame"
          d="M62 30 C69 40 73 46 70.5 54 C68.5 60.5 59 61.5 55.5 55 C52 48.5 57 42 62 30 Z"
          fill={`url(#${id}-flame)`}
        />
        <path
          className="mark-flame"
          d="M62.5 44 C65.5 48.5 66.5 51.5 64.8 54.5 C63.5 56.8 60.2 56.8 59.2 54.4 C58.2 51.8 60.4 48.6 62.5 44 Z"
          fill="#fffbe2"
        />
      </g>

      <path className="mark-spark" d="M84 18 l1.6 4.4 4.4 1.6 -4.4 1.6 -1.6 4.4 -1.6 -4.4 -4.4 -1.6 4.4 -1.6 Z" fill="#fff6a6" />
      <path className="mark-spark mark-spark-late" d="M24 20 l1 2.8 2.8 1 -2.8 1 -1 2.8 -1 -2.8 -2.8 -1 2.8 -1 Z" fill="#e9dcff" />
    </svg>
  );
}