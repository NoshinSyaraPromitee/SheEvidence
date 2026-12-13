import { useEffect, useRef } from "react";
import { useTheme } from "../lib/theme";

// The background scene, behind every page.
// Day: a clear morning sky with drifting clouds, soft hills, and grass with small flowers moving in
// the wind, under a semi-transparent white veil. Night: a deep sky full of twinkling stars, real
// constellations, a crescent moon and the odd shooting star, over dark grass with fireflies, under a
// soft dark veil. Both keep text easy to read. The canvases run at ~30 fps, pause when the tab is
// hidden, and stay still for people who ask their device for reduced motion.

type Palette = { back: string[]; mid: string[]; front: string[]; stem: string; petals: string[]; centre: string; fireflies: boolean };

const DAY: Palette = {
  back: ["#a9d18f", "#b3d798", "#9fca86"],
  mid: ["#86bb6c", "#7cb262", "#91c276", "#74aa5c"],
  front: ["#5f9b4d", "#6aa656", "#558f45", "#4c8640", "#72ad5b"],
  stem: "#5b8f47",
  petals: ["#ffffff", "#fff3b0", "#f9c6d3", "#d9cbf6", "#ffd9b5", "#ffffff"],
  centre: "#f1b53c",
  fireflies: false,
};
const NIGHT: Palette = {
  back: ["#1d3a44", "#21414a", "#1a3540"],
  mid: ["#21453f", "#285046", "#1d3f3a"],
  front: ["#15302c", "#1a3a33", "#12292a", "#1f443a"],
  stem: "#1e3d36",
  petals: ["#a3b3d8", "#93a5cc", "#b5aad3", "#9fc3b9"],
  centre: "#e9d27c",
  fireflies: true,
};

type Blade = { x: number; h: number; w: number; c: string; ph: number; amp: number; spd: number; flower?: { r: number; c: string } };
type Fly = { x: number; y: number; ph: number; sp: number; r: number };

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

function reducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** Shared canvas loop: sizes the canvas, redraws at ~fps, pauses when hidden, draws once for reduced motion. */
function useCanvas(draw: (ctx: CanvasRenderingContext2D, W: number, H: number, t: number, resized: boolean) => void, fps = 30) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = reducedMotion();
    let W = 0, H = 0, raf = 0, last = 0;
    const start = performance.now();
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(ctx, W, H, (performance.now() - start) / 1000, true);
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 1000 / fps) return;
      last = now;
      draw(ctx, W, H, (now - start) / 1000, false);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !still) raf = requestAnimationFrame(frame);
    };
    resize();
    if (!still) raf = requestAnimationFrame(frame);
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ref;
}

// ---------------- grass, flowers and (at night) fireflies ----------------
function makeBlades(W: number, H: number, p: Palette): Blade[][] {
  const layer = (n: number, hMin: number, hMax: number, wMin: number, wMax: number, colors: string[], flowerChance: number) =>
    Array.from({ length: n }, () => {
      const b: Blade = { x: rand(-10, W + 10), h: H * rand(hMin, hMax), w: rand(wMin, wMax), c: pick(colors), ph: rand(0, Math.PI * 2), amp: rand(0.05, 0.11), spd: rand(0.8, 1.3) };
      if (Math.random() < flowerChance) {
        b.flower = { r: rand(3, 5), c: pick(p.petals) };
        b.w = 1.3;
        b.c = p.stem;
      }
      return b;
    }).sort((a, b) => a.h - b.h);
  const per = W / 1000;
  return [
    layer(Math.round(700 * per), 0.3, 0.55, 2.4, 3.8, p.back, 0),
    layer(Math.round(560 * per), 0.4, 0.72, 2.8, 4.6, p.mid, 0.05),
    layer(Math.round(360 * per), 0.5, 0.95, 3.2, 5.6, p.front, 0.035),
  ];
}

function Grass({ palette }: { palette: Palette }) {
  const state = useRef<{ layers: Blade[][]; flies: Fly[] }>({ layers: [], flies: [] });
  const ref = useCanvas((ctx, W, H, t, resized) => {
    if (resized) {
      state.current.layers = makeBlades(W, H, palette);
      state.current.flies = palette.fireflies
        ? Array.from({ length: Math.round(W / 55) }, () => ({ x: rand(0, W), y: rand(H * 0.15, H * 0.9), ph: rand(0, 6.3), sp: rand(0.3, 0.8), r: rand(1.4, 2.4) }))
        : [];
    }
    ctx.clearRect(0, 0, W, H);
    const flowers: { x: number; y: number; r: number; c: string; a: number }[] = [];
    for (const blades of state.current.layers) {
      const paths = new Map<string, Path2D>(); // one fill per colour
      for (const b of blades) {
        const gust = 0.26 * Math.pow(Math.max(0, Math.sin(b.x * 0.0017 - t * 0.5)), 3);
        const a = 0.06 + b.amp * Math.sin(t * b.spd + b.x * 0.006 + b.ph) + gust;
        const tipX = b.x + Math.sin(a) * b.h;
        const tipY = H - Math.cos(a) * b.h;
        const cx = b.x + Math.sin(a * 0.45) * b.h * 0.55;
        const cy = H - b.h * 0.58;
        let path = paths.get(b.c);
        if (!path) paths.set(b.c, (path = new Path2D()));
        path.moveTo(b.x - b.w / 2, H + 2);
        path.quadraticCurveTo(cx - b.w * 0.25, cy, tipX, tipY);
        path.quadraticCurveTo(cx + b.w * 0.25, cy, b.x + b.w / 2, H + 2);
        path.closePath();
        if (b.flower) flowers.push({ x: tipX, y: tipY, r: b.flower.r, c: b.flower.c, a });
      }
      for (const [c, path] of paths) {
        ctx.fillStyle = c;
        ctx.fill(path);
      }
    }
    for (const f of flowers) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.a);
      ctx.fillStyle = f.c;
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * f.r * 0.85, Math.sin(ang) * f.r * 0.85, f.r * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = palette.centre;
      ctx.beginPath();
      ctx.arc(0, 0, f.r * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const f of state.current.flies) {
      const x = f.x + Math.sin(t * f.sp + f.ph) * 26;
      const y = f.y + Math.cos(t * f.sp * 0.8 + f.ph) * 14;
      const glow = 0.35 + 0.65 * Math.max(0, Math.sin(t * 1.6 + f.ph * 3));
      const g = ctx.createRadialGradient(x, y, 0, x, y, f.r * 6);
      g.addColorStop(0, `rgba(250, 245, 170, ${0.9 * glow})`);
      g.addColorStop(1, "rgba(250, 245, 170, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, f.r * 6, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return <canvas ref={ref} className="absolute inset-x-0 bottom-0 h-[34vh] min-h-36 w-full" />;
}

// ---------------- night sky: stars, constellations, shooting stars ----------------
type Star = { x: number; y: number; r: number; a: number; ph: number; sp: number; tint: string };
type Constellation = { at: [number, number]; size: number; stars: [number, number][]; lines: [number, number][] };

// Real star patterns (positions simplified), placed around the edges of the sky so cards don't hide them.
const CONSTELLATIONS: Constellation[] = [
  { // Orion: shoulders, the three belt stars, feet, head
    at: [0.66, 0.2], size: 0.2,
    stars: [[0.18, 0], [0.62, 0.06], [0.32, 0.45], [0.4, 0.42], [0.48, 0.39], [0.24, 0.88], [0.72, 0.82], [0.42, -0.15]],
    lines: [[7, 0], [7, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6]],
  },
  { // Big Dipper (Ursa Major)
    at: [0.04, 0.12], size: 0.24,
    stars: [[0.95, 0.1], [0.92, 0.45], [0.62, 0.55], [0.6, 0.28], [0.4, 0.22], [0.22, 0.18], [0, 0.3]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]],
  },
  { // Cassiopeia
    at: [0.4, 0.05], size: 0.13,
    stars: [[0, 0.2], [0.25, 0.6], [0.5, 0.35], [0.75, 0.7], [1, 0.3]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4]],
  },
  { // Cygnus (Northern Cross)
    at: [0.06, 0.42], size: 0.15,
    stars: [[0.5, 0], [0.5, 0.4], [0.5, 1], [0.12, 0.3], [0.88, 0.5]],
    lines: [[0, 1], [1, 2], [3, 1], [1, 4]],
  },
  { // Crux (Southern Cross)
    at: [0.88, 0.42], size: 0.08,
    stars: [[0.5, 0], [0.5, 1], [0.12, 0.45], [0.88, 0.55]],
    lines: [[0, 1], [2, 3]],
  },
];

function Stars() {
  const state = useRef<{ stars: Star[]; shoot: { x: number; y: number; start: number; dx: number; dy: number } | null; next: number }>({ stars: [], shoot: null, next: 4 });
  const ref = useCanvas((ctx, W, H, t, resized) => {
    const s = state.current;
    if (resized) {
      const tints = ["255,255,255", "255,255,255", "210,225,255", "255,240,215"];
      s.stars = Array.from({ length: Math.round((W * H) / 2300) }, () => ({
        x: rand(0, W), y: rand(0, H * 0.85), r: Math.random() < 0.08 ? rand(1.1, 1.7) : rand(0.35, 1), a: rand(0.45, 1), ph: rand(0, 6.3), sp: rand(0.6, 2.2), tint: pick(tints),
      }));
    }
    ctx.clearRect(0, 0, W, H);
    for (const st of s.stars) {
      const tw = 0.6 + 0.4 * Math.sin(t * st.sp + st.ph);
      ctx.fillStyle = `rgba(${st.tint},${st.a * tw})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    const unit = Math.min(W, H * 1.4);
    ctx.lineWidth = 1;
    for (const c of CONSTELLATIONS) {
      const pts = c.stars.map(([x, y]) => [c.at[0] * W + x * c.size * unit, c.at[1] * H + y * c.size * unit] as const);
      ctx.strokeStyle = "rgba(185, 205, 255, 0.3)";
      ctx.beginPath();
      for (const [a, b] of c.lines) {
        ctx.moveTo(pts[a][0], pts[a][1]);
        ctx.lineTo(pts[b][0], pts[b][1]);
      }
      ctx.stroke();
      pts.forEach(([x, y], i) => {
        const tw = 0.75 + 0.25 * Math.sin(t * 1.3 + i * 1.7 + c.at[0] * 9);
        const g = ctx.createRadialGradient(x, y, 0, x, y, 7);
        g.addColorStop(0, `rgba(255,255,255,${0.95 * tw})`);
        g.addColorStop(0.25, `rgba(215,228,255,${0.55 * tw})`);
        g.addColorStop(1, "rgba(215,228,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    // A shooting star every few seconds.
    if (!s.shoot && t > s.next) s.shoot = { x: rand(W * 0.15, W * 0.85), y: rand(0, H * 0.3), start: t, dx: rand(0.5, 0.9) * (Math.random() < 0.5 ? -1 : 1), dy: 0.45 };
    if (s.shoot) {
      const p = (t - s.shoot.start) / 0.9;
      if (p >= 1) {
        s.shoot = null;
        s.next = t + rand(5, 11);
      } else {
        const len = 160, dist = p * Math.min(W, 700);
        const hx = s.shoot.x + s.shoot.dx * dist, hy = s.shoot.y + s.shoot.dy * dist;
        const g = ctx.createLinearGradient(hx, hy, hx - s.shoot.dx * len, hy - s.shoot.dy * len);
        g.addColorStop(0, `rgba(255,255,255,${0.9 * (1 - p)})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx - s.shoot.dx * len, hy - s.shoot.dy * len);
        ctx.stroke();
      }
    }
  }, 24);
  return <canvas ref={ref} className="absolute inset-0 h-full w-full" />;
}

// ---------------- day sky ----------------
function Cloud({ top, width, duration, delay, opacity }: { top: string; width: number; duration: number; delay: number; opacity: number }) {
  return (
    <svg className="cloud" viewBox="0 0 220 90" width={width} style={{ top, opacity, animationDuration: `${duration}s`, animationDelay: `${-delay}s` }}>
      <g fill="#ffffff">
        <ellipse cx="110" cy="62" rx="100" ry="24" />
        <circle cx="70" cy="50" r="28" />
        <circle cx="112" cy="38" r="36" />
        <circle cx="156" cy="52" r="26" />
      </g>
      <ellipse cx="110" cy="74" rx="92" ry="12" fill="#e4eff7" opacity="0.8" />
    </svg>
  );
}

const CLOUDS = [
  { top: "6%", width: 260, duration: 150, delay: 20, opacity: 0.95 },
  { top: "14%", width: 180, duration: 190, delay: 120, opacity: 0.85 },
  { top: "4%", width: 320, duration: 230, delay: 160, opacity: 0.9 },
  { top: "22%", width: 150, duration: 170, delay: 70, opacity: 0.75 },
  { top: "11%", width: 220, duration: 210, delay: 200, opacity: 0.9 },
  { top: "27%", width: 120, duration: 160, delay: 10, opacity: 0.7 },
];

function Day() {
  return (
    <>
      <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, #86c3ea 0%, #a9d6f1 35%, #d4ecf6 62%, #eef6ec 100%)" }} />
      {/* morning sun: a little warmer as she moves through a record (--calm) */}
      <div
        className="absolute inset-0 transition-opacity duration-[1600ms]"
        style={{
          background: "radial-gradient(ellipse 45% 38% at 84% 6%, rgb(255 241 200 / 0.95), rgb(255 230 170 / 0.35) 45%, transparent 75%)",
          opacity: "calc(0.55 + var(--calm) * 0.45)",
        }}
      />
      {CLOUDS.map((c, i) => (
        <Cloud key={i} {...c} />
      ))}
      <svg className="absolute inset-x-0 bottom-0 h-[46vh] w-full" viewBox="0 0 1440 400" preserveAspectRatio="none">
        <path d="M0 210 C 220 140 420 170 640 190 C 860 210 1080 130 1440 170 L1440 400 L0 400 Z" fill="#cfe5c1" />
        <path d="M0 270 C 260 220 520 250 760 262 C 1000 274 1220 220 1440 240 L1440 400 L0 400 Z" fill="#b7d9a3" />
      </svg>
      <Grass palette={DAY} />
      {/* the white veil over the whole scene */}
      <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgb(255 255 255 / 0.36) 0%, rgb(255 255 255 / 0.42) 55%, rgb(255 255 255 / 0.5) 100%)" }} />
    </>
  );
}

// ---------------- night sky ----------------
function Night() {
  return (
    <>
      <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, #040818 0%, #0a1433 40%, #16234a 72%, #24335c 100%)" }} />
      <div className="absolute inset-0" style={{ background: "radial-gradient(ellipse 70% 45% at 30% 30%, rgb(110 90 190 / 0.18), transparent 70%)" }} />
      <Stars />
      {/* crescent moon with a soft glow */}
      <div className="absolute end-[9%] top-[7%] h-24 w-24 rounded-full" style={{ background: "radial-gradient(circle, rgb(230 236 255 / 0.35), transparent 70%)" }}>
        <svg viewBox="0 0 100 100" className="mark-sun h-full w-full">
          <defs>
            <mask id="meadow-moon">
              <rect width="100" height="100" fill="#fff" />
              <circle cx="62" cy="42" r="24" fill="#000" />
            </mask>
          </defs>
          <circle cx="50" cy="50" r="24" fill="#f3f1e2" mask="url(#meadow-moon)" />
        </svg>
      </div>
      <svg className="absolute inset-x-0 bottom-0 h-[46vh] w-full" viewBox="0 0 1440 400" preserveAspectRatio="none">
        <path d="M0 210 C 220 140 420 170 640 190 C 860 210 1080 130 1440 170 L1440 400 L0 400 Z" fill="#14233a" />
        <path d="M0 270 C 260 220 520 250 760 262 C 1000 274 1220 220 1440 240 L1440 400 L0 400 Z" fill="#182c40" />
      </svg>
      <Grass palette={NIGHT} />
      {/* a soft dark veil, lighter at the top so the stars still shine */}
      <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgb(4 8 24 / 0.08) 0%, rgb(4 8 24 / 0.22) 55%, rgb(4 8 24 / 0.42) 100%)" }} />
    </>
  );
}

export default function Meadow() {
  const theme = useTheme();
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-20 overflow-hidden print:hidden">
      {theme === "dark" ? <Night key="night" /> : <Day key="day" />}
    </div>
  );
}