// Two sky layers over the night background. Their opacity follows --calm (see lib/calm.ts),
// so the sky slowly turns from night, to a sage-green dawn, to a pastel green and peach morning.
export default function Sky() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-20 print:hidden">
      <div className="sky-layer sky-dawn" />
      <div className="sky-layer sky-day" />
    </div>
  );
}