// The brand mark: five petals around a keyhole. Soft outside, locked at the centre.
export default function Blossom({ className = "" }: { className?: string }) {
  const petals = [0, 72, 144, 216, 288];
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {petals.map((deg, i) => (
        <ellipse
          key={deg}
          cx="50"
          cy="27"
          rx="17"
          ry="25"
          transform={`rotate(${deg} 50 50)`}
          className={i % 2 ? "fill-violet-300" : "fill-violet-200"}
          opacity="0.9"
        />
      ))}
      <circle cx="50" cy="50" r="15" className="fill-violet-700" />
      <circle cx="50" cy="46.5" r="4.2" className="fill-white" />
      <path d="M47.6 48.5h4.8l1.6 9.5h-8z" className="fill-white" />
    </svg>
  );
}
