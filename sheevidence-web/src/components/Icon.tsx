const paths = {
  check: "M5 13l4 4L19 7",
  x: "M6 6l12 12M18 6L6 18",
  spark: "M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z",
  warn: "M12 3L2 20h20L12 3zm0 6v5m0 3v.01",
  download: "M12 3v12m-5-5l5 5 5-5M5 21h14",
  external: "M7 17L17 7M8 7h9v9",
  left: "M19 12H5m7-7l-7 7 7 7",
  right: "M5 12h14m-7-7l7 7-7 7",
  lock: "M6 11h12v10H6zM8 11V7a4 4 0 018 0v4",
};
export default function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: "inline-block", verticalAlign: "-0.125em" }}>
      <path d={paths[name]} />
    </svg>
  );
}