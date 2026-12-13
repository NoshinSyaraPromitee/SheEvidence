import { useEffect, useRef } from "react";

// Animated night sky behind every page: glowing stars that twinkle and drift,
// big stars with a light cross, and an occasional shooting star.
// One fixed canvas; pauses when the tab is hidden; still image if the user prefers reduced motion.

type Star = { x: number; y: number; r: number; phase: number; speed: number; color: number; big: boolean; drift: number };
type Shooter = { x: number; y: number; vx: number; vy: number; life: number; max: number };

const COLORS = ["255,240,150", "255,255,255", "232,251,87", "226,208,255"];

function makeSprite(rgb: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, `rgba(${rgb},1)`);
  grd.addColorStop(0.1, `rgba(${rgb},0.95)`);
  grd.addColorStop(0.28, `rgba(${rgb},0.35)`);
  grd.addColorStop(0.6, `rgba(${rgb},0.08)`);
  grd.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return c;
}

export default function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let reduce = false;
    try {
      reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      /* ignore */
    }

    const sprites = COLORS.map(makeSprite);
    let w = 0;
    let h = 0;
    let stars: Star[] = [];
    let shooter: Shooter | null = null;
    let nextShot = performance.now() + 3000 + Math.random() * 5000;
    let raf = 0;

    const pickColor = () => {
      const r = Math.random();
      return r < 0.4 ? 0 : r < 0.7 ? 1 : r < 0.85 ? 2 : 3;
    };
    const makeStar = (): Star => {
      const big = Math.random() < 0.07;
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        r: big ? 1.8 + Math.random() * 1.6 : 0.4 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2,
        speed: 0.5 + Math.random() * 1.8,
        color: pickColor(),
        big,
        drift: 0.004 + Math.random() * 0.012,
      };
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(420, Math.round((w * h) / 4800));
      stars = Array.from({ length: count }, makeStar);
      if (reduce) draw(0, 0);
    };

    const draw = (t: number, dt: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (const s of stars) {
        const tw = reduce ? 0.85 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(s.phase + t * 0.001 * s.speed));
        const size = s.r * (s.big ? 12 : 9);
        ctx.globalAlpha = tw;
        ctx.drawImage(sprites[s.color], s.x - size / 2, s.y - size / 2, size, size);
        if (s.big) {
          // light cross, like a star seen through the night air
          const len = s.r * (5 + 5 * tw);
          const grd = ctx.createLinearGradient(s.x - len, s.y, s.x + len, s.y);
          grd.addColorStop(0, `rgba(${COLORS[s.color]},0)`);
          grd.addColorStop(0.5, `rgba(${COLORS[s.color]},${0.75 * tw})`);
          grd.addColorStop(1, `rgba(${COLORS[s.color]},0)`);
          ctx.fillStyle = grd;
          ctx.fillRect(s.x - len, s.y - 0.6, len * 2, 1.2);
          const grdV = ctx.createLinearGradient(s.x, s.y - len, s.x, s.y + len);
          grdV.addColorStop(0, `rgba(${COLORS[s.color]},0)`);
          grdV.addColorStop(0.5, `rgba(${COLORS[s.color]},${0.75 * tw})`);
          grdV.addColorStop(1, `rgba(${COLORS[s.color]},0)`);
          ctx.fillStyle = grdV;
          ctx.fillRect(s.x - 0.6, s.y - len, 1.2, len * 2);
        }
        if (!reduce) {
          s.x += s.drift * dt * 0.06;
          if (s.x > w + 10) s.x = -10;
        }
      }

      if (!reduce) {
        if (!shooter && t > nextShot) {
          const fromLeft = Math.random() < 0.5;
          const speed = 0.9 + Math.random() * 0.5;
          shooter = {
            x: fromLeft ? Math.random() * w * 0.4 : w * 0.6 + Math.random() * w * 0.4,
            y: Math.random() * h * 0.35,
            vx: (fromLeft ? 1 : -1) * speed,
            vy: speed * 0.45,
            life: 0,
            max: 900 + Math.random() * 500,
          };
        }
        if (shooter) {
          shooter.life += dt;
          shooter.x += shooter.vx * dt;
          shooter.y += shooter.vy * dt;
          const p = shooter.life / shooter.max;
          const fade = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;
          const tail = 120;
          const norm = Math.hypot(shooter.vx, shooter.vy);
          const tx = shooter.x - (shooter.vx / norm) * tail;
          const ty = shooter.y - (shooter.vy / norm) * tail;
          const grd = ctx.createLinearGradient(tx, ty, shooter.x, shooter.y);
          grd.addColorStop(0, "rgba(232,251,87,0)");
          grd.addColorStop(1, `rgba(255,250,200,${0.9 * Math.max(fade, 0)})`);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = grd;
          ctx.lineWidth = 1.6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(shooter.x, shooter.y);
          ctx.stroke();
          ctx.globalAlpha = Math.max(fade, 0);
          ctx.drawImage(sprites[0], shooter.x - 9, shooter.y - 9, 18, 18);
          if (shooter.life >= shooter.max) {
            shooter = null;
            nextShot = t + 6000 + Math.random() * 9000;
          }
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    };

    let last = performance.now();
    const loop = (t: number) => {
      const dt = Math.min(t - last, 50);
      last = t;
      draw(t, dt);
      raf = requestAnimationFrame(loop);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduce) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };

    resize();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    if (!reduce) raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="starfield pointer-events-none fixed inset-0 -z-10 print:hidden" />;
}