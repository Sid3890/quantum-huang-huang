import { useEffect, useRef } from "react";
import { readInks } from "./palette";

const REACH = 170;
const TAU = Math.PI * 2;

/**
 * Dust drifting behind the page. Motes near the pointer warm to orange and cool
 * again behind it: looking at light disturbs it, which is what gives Eve away.
 */
export function Dust() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    if (!ctx) return;
    let inks = readInks(canvas),
      frames = 0;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointer = { x: 0, y: 0, moved: -Infinity };
    let frame = 0,
      last = 0,
      width = 0,
      height = 0;
    let motes: {
      x: number;
      y: number;
      size: number;
      speed: number;
      heat: number;
    }[] = [];

    function resize() {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      motes = Array.from(
        { length: Math.min(1100, Math.round((width * height) / 1500)) },
        () => ({
          x: Math.random() * width,
          y: Math.random() * height,
          size: 0.4 + Math.random() * 0.8,
          speed: 2 + Math.random() * 6,
          heat: 0,
        }),
      );
    }
    function draw(now: number) {
      const t = now / 1000,
        dt = Math.min(0.1, t - last),
        awake = now - pointer.moved < 1500;
      last = t;
      if (!inks || ++frames % 60 === 0) inks = readInks(canvas);
      ctx.clearRect(0, 0, width, height);
      if (!inks) {
        frame = requestAnimationFrame(draw);
        return;
      }
      for (const [i, m] of motes.entries()) {
        m.x = (m.x + m.speed * dt) % width;
        const dx = m.x - pointer.x,
          dy = m.y - pointer.y,
          away = Math.hypot(dx, dy) || 1,
          target = awake ? Math.max(0, 1 - away / REACH) : 0;
        // Quick to warm, slow to cool, so the path stays visible for a moment.
        m.heat +=
          (target - m.heat) * Math.min(1, dt * (target > m.heat ? 7 : 1.4));
        const shift = m.heat * 8,
          x = m.x - (dy / away) * shift,
          y = m.y + (dx / away) * shift;
        ctx.beginPath();
        ctx.arc(x, y, m.size + m.heat * 1.1, 0, TAU);
        ctx.fillStyle = inks.dust;
        ctx.globalAlpha = (0.15 + 0.1 * Math.sin(t * 0.6 + i)) * (1 - m.heat);
        ctx.fill();
        if (m.heat > 0.02) {
          ctx.fillStyle = inks.eve;
          ctx.globalAlpha = Math.min(0.9, m.heat * 1.2);
          ctx.fill();
        }
      }
      if (!still.matches) frame = requestAnimationFrame(draw);
    }
    const restart = () => {
      cancelAnimationFrame(frame);
      resize();
      frame = requestAnimationFrame(draw);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.moved = performance.now();
    };
    restart();
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("resize", restart);
    still.addEventListener("change", restart);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("resize", restart);
      still.removeEventListener("change", restart);
    };
  }, []);
  return <canvas ref={ref} className="dust" aria-hidden="true" />;
}
