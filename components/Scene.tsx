import { useEffect, useRef } from "react";
import type { Photon } from "@/engine/simulate";
import { useSim } from "@/state/playback";
import { frameAt, isSlow } from "@/state/timeline";

export type Name = "Alice" | "Eve" | "Bob";
/** Alice and Bob stand this far in from the edges, as a share of the width. */
export const EDGE = 0.15;
/** Height of the channel, as a share of the scene. Matches --middle in CSS. */
const MIDDLE = 0.4;
const FLIGHT = 900;
const STRANDS = 24;
const TAU = Math.PI * 2;

/** Rings of a unit sphere: parallels, then meridians. */
const rings: [number, number, number][][] = [
  ...[-0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8].map((y) =>
    circle((a) => {
      const r = Math.sqrt(1 - y * y);
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    }),
  ),
  ...Array.from({ length: 9 }, (_, i) =>
    circle((a) => {
      const turn = (i * Math.PI) / 9;
      return [
        Math.cos(a) * Math.cos(turn),
        Math.sin(a),
        Math.cos(a) * Math.sin(turn),
      ];
    }),
  ),
];
function circle(point: (a: number) => [number, number, number]) {
  return Array.from({ length: 49 }, (_, i) => point((i / 48) * TAU));
}
// A fixed scatter, so the dust looks the same on every visit.
const dust = Array.from({ length: 150 }, (_, i) => {
  const at = (k: number) => (Math.sin((i + 1) * k) * 43758.5453) % 1;
  return {
    x: Math.abs(at(12.9898)),
    y: Math.abs(at(78.233)),
    size: 0.5 + Math.abs(at(37.719)) * 0.9,
    speed: 0.002 + Math.abs(at(93.989)) * 0.005,
  };
});

/** The spheres, the wave between them, and the photons streaming past. */
export function Scene({ active }: { active: Name | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const hovered = useRef(active);
  useEffect(() => {
    hovered.current = active;
  }, [active]);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    if (!ctx) return;
    const css = getComputedStyle(document.documentElement);
    const color = (name: string) => css.getPropertyValue("--" + name).trim();
    const bg = color("bg"),
      ink = {
        Alice: color("text"),
        Eve: color("signal"),
        Bob: color("bob"),
      };
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const spin = { Alice: 0, Eve: 2, Bob: 4 };
    let frame = 0,
      width = 0,
      height = 0,
      last = 0,
      flow = 0,
      energy = 0.6,
      presence = useSim.getState().settings.eve ? 1 : 0,
      seen = 0;
    let stream: { photon: Photon; age: number }[] = [];

    const line = (stroke: string, alpha: number, thickness: number) => {
      ctx.strokeStyle = stroke;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = thickness;
      ctx.stroke();
      ctx.globalAlpha = 1;
    };

    const fill = (show: number) => {
      ctx.fillStyle = bg;
      ctx.globalAlpha = Math.max(0, (show - 0.2) / 0.8);
      ctx.fill();
      ctx.globalAlpha = 1;
    };

    function drawDust(t: number) {
      ctx.fillStyle = ink.Alice;
      for (const [i, d] of dust.entries()) {
        ctx.globalAlpha = 0.14 + 0.12 * Math.sin(t * 0.6 + i);
        const x = ((d.x + t * d.speed) % 1) * width;
        ctx.beginPath();
        ctx.arc(x, d.y * height, d.size, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    const alongX = (u: number) => width * (EDGE + u * (1 - 2 * EDGE));
    function waveY(u: number, strand: number) {
      // Quiet at Alice, Eve and Bob, full in between.
      const envelope = Math.sin(u * TAU);
      return (
        height * MIDDLE +
        Math.sin(u * TAU * 4 - flow + strand * 0.16) *
          envelope *
          Math.sin(Math.PI * (u * 4 + 0.25) + strand * 0.08 + flow * 0.22) *
          (height * 0.07 + strand * height * 0.0056) *
          energy
      );
    }
    function drawWave() {
      const steps = width < 700 ? 60 : 110;
      const half = (from: number, stroke: string, strength: number) => {
        for (let k = 0; k < STRANDS; k++) {
          ctx.beginPath();
          for (let i = 0; i <= steps; i++) {
            const u = from + (i / steps) * 0.5;
            ctx.lineTo(alongX(u), waveY(u, k));
          }
          const main = k % 6 === 0;
          line(stroke, (main ? 0.75 : 0.26) * strength, main ? 1.4 : 0.7);
        }
      };
      half(0, ink.Alice, 1);
      // Past Eve, the light is no longer what Alice sent.
      if (presence > 0.01) half(0.5, ink.Eve, presence);
      if (presence < 0.99) half(0.5, ink.Alice, 1 - presence);
      ctx.beginPath();
      ctx.moveTo(alongX(0), height * MIDDLE);
      ctx.lineTo(alongX(1), height * MIDDLE);
      line(ink.Alice, 0.35, 1);
    }

    function drawSphere(name: Name, u: number, radius: number, show: number) {
      const x = alongX(u),
        y = height * MIDDLE,
        stroke = ink[name],
        lit = hovered.current === name ? 1.5 : 1,
        tilt = 0.42,
        cos = Math.cos(spin[name]),
        sin = Math.sin(spin[name]);
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      // While Eve is away the light passes straight through.
      fill(show);
      line(stroke, 0.8 * show, 1.2);

      // Far lines first and fainter, then near ones. That gives the depth.
      for (const near of [false, true]) {
        ctx.beginPath();
        for (const ring of rings) {
          let drawing = false;
          for (const [px, py, pz] of ring) {
            const rx = px * cos + pz * sin,
              rz = pz * cos - px * sin,
              ry = py * Math.cos(tilt) - rz * Math.sin(tilt),
              depth = py * Math.sin(tilt) + rz * Math.cos(tilt);
            if (depth > 0 !== near) {
              drawing = false;
              continue;
            }
            if (drawing) ctx.lineTo(x + rx * radius, y + ry * radius);
            else ctx.moveTo(x + rx * radius, y + ry * radius);
            drawing = true;
          }
        }
        line(stroke, Math.min(1, (near ? 0.42 : 0.13) * lit) * show, 0.8);
      }

      for (const [i, [rx, ry, lean]] of (
        [
          [1.42, 0.5, -0.55],
          [1.3, 0.66, 0.75],
        ] as const
      ).entries()) {
        ctx.beginPath();
        ctx.ellipse(x, y, radius * rx, radius * ry, lean, 0, TAU);
        line(stroke, (i ? 0.28 : 0.5) * show, 0.8);
        for (const offset of [0, Math.PI]) {
          const a = spin[name] * (i ? -1.3 : 1.7) + offset + i,
            ox = Math.cos(a) * radius * rx,
            oy = Math.sin(a) * radius * ry;
          ctx.beginPath();
          ctx.arc(
            x + ox * Math.cos(lean) - oy * Math.sin(lean),
            y + ox * Math.sin(lean) + oy * Math.cos(lean),
            offset ? 1.6 : 2.6,
            0,
            TAU,
          );
          ctx.globalAlpha = show;
          ctx.fillStyle = stroke;
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
      // The lens that holds the filter.
      ctx.beginPath();
      ctx.arc(x, y, radius * 0.42, 0, TAU);
      fill(show);
      line(stroke, 0.7 * show, 1);
    }

    function photon(u: number, angle: number, stroke: string, size: number) {
      const x = alongX(u),
        y = height * MIDDLE,
        a = (-angle * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(a) * size, y - Math.sin(a) * size);
      ctx.lineTo(x + Math.cos(a) * size, y + Math.sin(a) * size);
      return (alpha: number) => line(stroke, alpha, 2);
    }
    function trail(u: number, angle: number, stroke: string, from: number) {
      for (let k = 5; k; k--) {
        const at = u - k * 0.014;
        if (at > from) photon(at, angle, stroke, 13 - k * 1.6)(0.6 - k * 0.1);
      }
    }
    function drawPhotons(dt: number) {
      const s = useSim.getState(),
        running = s.status === "running";
      if (s.sent < seen) {
        seen = s.sent;
        stream = [];
      }
      if (s.run && running && s.sent - seen < 40)
        for (; seen < s.sent; seen++)
          if (!isSlow(seen, false))
            stream.push({ photon: s.run.photons[seen], age: 0 });
      seen = s.sent;
      if (s.status !== "paused")
        for (const p of stream) p.age += dt * 1000 * s.speed;
      stream = stream.filter((p) => p.age < FLIGHT);
      for (const { photon: p, age } of stream) {
        const u = age / FLIGHT,
          copied = p.eve && u >= 0.5,
          { angle } = copied ? p.eve! : p.alice,
          stroke = copied ? ink.Eve : ink.Alice;
        trail(u, angle, stroke, copied ? 0.5 : 0);
        photon(u, angle, stroke, 13)(1);
      }
      const current = s.run?.photons[s.sent];
      if (current && running && isSlow(s.sent, s.stepping)) {
        const f = frameAt(current, s.elapsed);
        if (f.phase === "out") trail(f.x, f.angle, ink.Alice, 0);
        if (f.phase === "resend") trail(f.x, f.angle, ink.Eve, 0.5);
      }
    }

    function draw(now: number) {
      const t = now / 1000,
        dt = Math.min(0.1, t - last),
        s = useSim.getState(),
        running = s.status === "running";
      last = t;
      const box = canvas.getBoundingClientRect(),
        ratio = Math.min(2, window.devicePixelRatio || 1);
      if (box.width !== width || box.height !== height) {
        ({ width, height } = box);
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      const ease = still.matches ? 1 : Math.min(1, dt * 4);
      energy += ((running ? 1 : 0.7) - energy) * ease;
      presence += ((s.settings.eve ? 1 : 0) - presence) * ease;
      flow += dt * (running ? 3 : 1.1);
      for (const name of ["Alice", "Eve", "Bob"] as const)
        spin[name] +=
          dt * (hovered.current === name ? 1 : running ? 0.5 : 0.25);
      if (width && height) {
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.clearRect(0, 0, width, height);
        const radius = Math.min(
          height * 0.25,
          width * (width > 720 ? 0.085 : 0.11),
        );
        drawDust(t);
        drawWave();
        drawPhotons(dt);
        drawSphere("Alice", 0, radius, 1);
        drawSphere("Eve", 0.5, radius, 0.2 + presence * 0.8);
        drawSphere("Bob", 1, radius, 1);
      }
      if (!still.matches) frame = requestAnimationFrame(draw);
    }
    const restart = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    // With reduced motion the scene is one still picture, redrawn when needed.
    const unsubscribe = useSim.subscribe((s, old) => {
      if (still.matches && s.settings.eve !== old.settings.eve) restart();
    });
    restart();
    still.addEventListener("change", restart);
    window.addEventListener("resize", restart);
    return () => {
      cancelAnimationFrame(frame);
      unsubscribe();
      still.removeEventListener("change", restart);
      window.removeEventListener("resize", restart);
    };
  }, []);
  return <canvas ref={ref} className="canvas" aria-hidden="true" />;
}
