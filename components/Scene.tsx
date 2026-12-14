import { useEffect, useRef } from "react";
import type { Basis } from "@/engine/quantum";
import type { Photon } from "@/engine/simulate";
import { useSim } from "@/state/playback";
import { frameAt, isSlow } from "@/state/timeline";
import { drawBeam } from "./beam";
import { drawOrb } from "./orb";
import { lightColor, plainLight, readInks, type Inks } from "./palette";

export type Name = "Alice" | "Eve" | "Bob";
export type Filters = Record<Name, Basis | null>;
const names = ["Alice", "Eve", "Bob"] as const;
const FLIGHT = 900;
const INTRO = 2000;
const TILT = 0.38;
/** Set in sessionStorage once the opening has been watched or skipped. */
export const SEEN = "qubit-intro";

export interface SceneProps {
  active?: Name | null;
  filters?: Filters;
  /** How much of the light Eve reads, 0 to 1. Left out, the scene follows the simulator. */
  eve?: number;
  /** How badly she disturbs the light. Left out, it matches how much she reads. */
  damage?: number;
  /** An ordinary signal, with no angles of light to see. */
  plain?: boolean;
  /** Bob keeps finding errors. */
  alarm?: boolean;
  /** Leaves room for a list on the left. */
  shelf?: boolean;
  /** The one to look at. The others dim. */
  subject?: Name;
  /** Which screen this is. The orbs turn as it changes. */
  at?: number;
  noise?: number;
  busy?: boolean;
  /** Makes room for a panel on the right. */
  aside?: boolean;
}

/** Width of the results panel. Matches .result in the stylesheet. */
const panelWidth = (width: number) =>
  Math.min(460, Math.max(380, width * 0.3)) + 24;

/** Space under an orb for its name and role, from the top of the name. */
const NAMES = 45;
/** Where the words end and the controls begin, ignoring any movement. */
function edges(host: HTMLElement, narrow: boolean) {
  const theatre = host.parentElement;
  if (!theatre) return null;
  const find = (s: string) => theatre.querySelector<HTMLElement>(s);
  const top = (el: HTMLElement | null) => {
    let sum = 0;
    for (; el && el !== theatre; el = el.offsetParent as HTMLElement | null)
      sum += el.offsetTop;
    return sum;
  };
  const words = (narrow && find(".questions")) || find("[data-words]"),
    // Notes about one photon use the space where the caption was.
    noted = find(".note"),
    controls = (noted && find(".console")) || find(".deckArea");
  return {
    names: noted ? (narrow ? 186 : 112) : NAMES,
    from: words ? top(words) + words.offsetHeight : 0,
    to: controls ? top(controls) : theatre.clientHeight - 24,
  };
}

/** Where the list of questions ends. Matches .questions in the stylesheet. */
const shelfWidth = (width: number) => Math.max(24, (width - 1200) / 2) + 272;

/**
 * Alice, Eve and Bob, the light between them, and the photons streaming past.
 * It tells the page where everything is through CSS variables on its parent.
 */
export function Scene(props: SceneProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const settings = useSim((s) => s.settings);
  // The drawing loop outlives renders, so it reads everything through this ref.
  // That includes the store, which is replaced when its code hot-reloads.
  const latest = useRef({ ...props, settings, sim: useSim });
  const redraw = useRef<() => void>(undefined);
  useEffect(() => {
    latest.current = { ...props, settings, sim: useSim };
    redraw.current?.();
  });
  useEffect(() => {
    const canvas = ref.current!,
      host = canvas.parentElement!;
    const ctx = canvas.getContext("2d")!;
    if (!ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const orbs = {
      Alice: { yaw: 0, pitch: TILT, push: 0, lit: 0, filter: 0, show: 1 },
      Eve: { yaw: 2, pitch: TILT, push: 0, lit: 0, filter: 45, show: 1 },
      Bob: { yaw: 4, pitch: TILT, push: 0, lit: 0, filter: 0, show: 1 },
    };
    const pulses: Record<Name, { color: string; t: number } | null> = {
      Alice: null,
      Eve: null,
      Bob: null,
    };
    const first = latest.current;
    let inks: Inks | null = null,
      frames = 0,
      frame = 0,
      width = 0,
      height = 0,
      radius = 0,
      last = 0,
      flow = 0,
      energy = 0.7,
      noise = 0,
      room = 0,
      from = 0,
      to = 0,
      under = NAMES,
      gap = { from: 0, to: 0, names: NAMES },
      looked = 0,
      leaving = false,
      left = 0,
      at = first.at ?? 0,
      neutral = 0,
      fresh = true,
      alarmed = 0,
      focus = 0,
      hold = 0,
      seen = 0,
      xs: [number, number, number] = [0, 0, 0],
      y = 0,
      eve = first.eve ?? (first.settings.eve ? 1 : 0),
      damage = eve;
    let stream: { photon: Photon; age: number }[] = [];
    let began: number | null = null,
      ready = still.matches || !!sessionStorage.getItem(SEEN);
    let held: { name: Name; x: number; y: number } | null = null;

    const skip = () => {
      ready = true;
    };
    const pulse = (name: Name, color: string) => {
      const p = pulses[name];
      if (!p || p.t > 0.55) pulses[name] = { color, t: 0 };
    };

    function layout(dt: number) {
      const box = canvas.getBoundingClientRect(),
        ratio = Math.min(2, window.devicePixelRatio || 1);
      if (box.width !== width || box.height !== height) {
        ({ width, height } = box);
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const { aside, shelf } = latest.current,
        wide = width > 1000,
        target = aside && !leaving && wide ? panelWidth(width) : 0;
      room += (target - room) * (still.matches ? 1 : Math.min(1, dt * 9));
      // Narrow windows have no side panel, so give the space back at once.
      if (!wide || Math.abs(target - room) < 0.5) room = target;
      const glide = (value: number, goal: number) =>
        fresh || still.matches
          ? goal
          : value + (goal - value) * Math.min(1, dt * 8);
      // Asking the page for sizes is slow, so do it a few times a second.
      if (fresh || still.matches || ++looked % 8 === 0) {
        gap = edges(host, !wide) ?? gap;
        // Move back as a drawer slides away, not after it has gone.
        leaving = !!host.parentElement?.querySelector("dialog.leaving");
      }
      from = glide(from, gap.from);
      to = glide(to, gap.to);
      under = glide(under, gap.names);
      left = wide ? glide(left, shelf ? shelfWidth(width) : 0) : 0;
      const space = width - room - left,
        edge = width > 720 ? 0.16 : 0.17;
      // An orb, then its name starting 1.3 radii below the center.
      const free = Math.max(0, to - from - under - 16);
      radius = Math.max(
        24,
        Math.min(
          height * 0.205,
          space * (width > 720 ? 0.112 : 0.115),
          free / 2.35,
        ),
      );
      y = from + 8 + radius * 1.05 + Math.max(0, free - radius * 2.35) / 2;
      xs = [left + space * edge, left + space / 2, left + space * (1 - edge)];
      const place: Record<string, number> = {
        "--ax": xs[0],
        "--ex": xs[1],
        "--bx": xs[2],
        "--cy": y,
        "--r": radius,
      };
      for (const name in place) {
        const value = place[name].toFixed(1) + "px";
        if (host.style.getPropertyValue(name) !== value)
          host.style.setProperty(name, value);
      }
    }

    function photon(
      u: number,
      angle: number,
      size: number,
      alpha: number,
      touched: boolean,
    ) {
      const x = xs[0] + u * (xs[2] - xs[0]),
        a = (angle * Math.PI) / 180,
        dx = Math.cos(a) * size,
        dy = Math.sin(a) * size;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = lightColor(inks!, angle);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x - dx, y + dy);
      ctx.lineTo(x + dx, y - dy);
      ctx.stroke();
      if (touched && alpha === 1) {
        ctx.strokeStyle = inks!.eve;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, size + 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    function trail(u: number, angle: number, from: number, touched: boolean) {
      for (let k = 6; k; k--) {
        const at = u - k * 0.012;
        if (at > from) photon(at, angle, 13 - k * 1.4, 0.6 - k * 0.08, touched);
      }
    }
    function drawPhotons(dt: number) {
      const s = latest.current.sim.getState(),
        running = s.status === "running";
      if (s.sent < seen) {
        seen = s.sent;
        stream = [];
      }
      if (s.run && running && s.sent - seen < 40)
        for (; seen < s.sent; seen++)
          if (!isSlow(seen, false)) {
            const next = s.run.photons[seen];
            // Big runs would draw a solid wall, so show one every few frames.
            if (stream.length && stream[stream.length - 1].age < 45) continue;
            stream.push({ photon: next, age: 0 });
            pulse("Alice", lightColor(inks!, next.alice.angle));
          }
      seen = s.sent;
      if (s.status !== "paused")
        for (const p of stream) p.age += dt * 1000 * s.speed;
      stream = stream.filter(({ age, photon: p }) => {
        if (age > FLIGHT * 0.9)
          pulse("Bob", lightColor(inks!, (p.eve ?? p.alice).angle));
        return age < FLIGHT;
      });
      for (const { photon: p, age } of stream) {
        const u = age / FLIGHT,
          copied = !!p.eve && u >= 0.5,
          { angle } = copied ? p.eve! : p.alice;
        if (p.eve && Math.abs(u - 0.5) < 0.04)
          pulse("Eve", lightColor(inks!, p.eve.angle));
        trail(u, angle, copied ? 0.5 : 0, copied);
        photon(u, angle, 13, 1, copied);
      }
      const current = s.run?.photons[s.sent];
      let follow = 0;
      if (current && running && isSlow(s.sent, s.stepping)) {
        const f = frameAt(current, s.elapsed);
        focus = f.angle;
        follow = 1;
        const color = lightColor(inks!, f.angle);
        if (f.phase === "out" && f.x < 0.05) pulse("Alice", color);
        if (f.phase === "eve") pulse("Eve", color);
        if (f.phase === "bob") pulse("Bob", color);
        if (f.phase === "out") trail(f.x, f.angle, 0, false);
        if (f.phase === "resend") trail(f.x, f.angle, 0.5, true);
      }
      hold += (follow - hold) * Math.min(1, dt * 6);
    }

    function draw(now: number) {
      const time = now / 1000,
        dt = Math.min(0.1, time - last);
      last = time;
      // Styles can arrive late or change, so keep checking them.
      if (!inks || ++frames % 60 === 0) inks = readInks(canvas);
      layout(dt);
      ctx.clearRect(0, 0, width, height);
      if (inks && width && height) paint(time, now, dt);
      if (!still.matches || !inks) frame = requestAnimationFrame(draw);
    }
    function paint(time: number, now: number, dt: number) {
      const s = latest.current.sim.getState(),
        { current } = latest,
        live = current.eve === undefined,
        running = live ? s.status === "running" : !!current.busy,
        ease = still.matches ? 1 : Math.min(1, dt * 4);
      const { settings: set } = current;
      const reads = set.eve ? set.interception / 100 : 0;
      const present = current.eve ?? reads,
        harm = current.damage ?? present,
        gray = current.plain ? 1 : 0;
      if (fresh) {
        eve = present;
        damage = harm;
        neutral = gray;
        fresh = false;
      }
      eve += (present - eve) * ease;
      damage += (harm - damage) * ease;
      neutral += (gray - neutral) * ease;
      const ink = plainLight(inks!, neutral);
      if (current.alarm && ready && time - alarmed > 1.1) {
        alarmed = time;
        pulse("Bob", ink.eve);
      }
      noise += ((live ? set.noise / 20 : (current.noise ?? 0)) - noise) * ease;
      energy += ((running ? 1 : 0.72) - energy) * ease;
      flow += dt * (running ? 3.4 : 1.2);

      const to = current.at ?? 0;
      if (to !== at) {
        for (const name of names) orbs[name].push += to > at ? -5 : 5;
        at = to;
      }

      let grown = 1;
      if (!ready) {
        began ??= now;
        grown = Math.min(1, (now - began) / INTRO);
        if (grown === 1) skip();
      }
      const part = (from: number, to: number) => {
        const t = Math.min(1, Math.max(0, (grown - from) / (to - from)));
        return 1 - (1 - t) ** 3;
      };

      const looks = names.map((name, i) => {
        const orb = orbs[name],
          lit = current.active === name || held?.name === name ? 1 : 0;
        orb.lit += (lit - orb.lit) * Math.min(1, dt * 8);
        const dim = current.subject && current.subject !== name ? 0.5 : 1;
        orb.show += (dim - orb.show) * ease;
        if (held?.name !== name) {
          orb.yaw += dt * (running ? 0.5 : 0.22) + orb.push * dt;
          orb.push *= Math.exp(-dt * 2);
          orb.pitch += (TILT - orb.pitch) * Math.min(1, dt * 1.5);
        }
        // With nothing to measure, each filter keeps trying both positions.
        const basis = current.filters?.[name],
          idle = still.matches ? i % 2 : Math.floor(time / 3 + i / 3) % 2,
          target = (basis ? basis === "X" : idle) ? 45 : 0;
        orb.filter +=
          (target - orb.filter) * (still.matches ? 1 : Math.min(1, dt * 9));
        const here = name === "Eve" ? 0.22 + 0.78 * eve : 1;
        const p = pulses[name];
        if (p && (p.t += dt * 1.7) > 1) pulses[name] = null;
        return {
          ...orb,
          x: xs[i],
          y,
          r: radius,
          lean: [-0.42, 0.3, 0.46][i],
          specks: name !== "Eve",
          ink: [inks!.alice, inks!.eve, inks!.bob][i],
          show: orb.show * here,
          solid: here,
          grow: part(i * 0.12, 0.62 + i * 0.12),
          pulse: pulses[name],
          time,
        };
      });
      if (eve < 0.03) looks[1].ink = inks!.bob;
      for (const look of looks) drawOrb(ctx, look, ink, false);
      drawBeam(
        ctx,
        {
          xs,
          y,
          swing: radius * 1.02 * energy,
          flow,
          time,
          damage,
          noise,
          grow: part(0.45, 1),
          focus,
          hold,
        },
        ink,
      );
      if (live) drawPhotons(dt);
      for (const look of looks) drawOrb(ctx, look, ink, true);
    }

    const restart = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    // With reduced motion the scene is one still picture, redrawn when needed.
    redraw.current = () => {
      if (still.matches) restart();
    };

    const grab = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect(),
        x = e.clientX - box.left,
        top = e.clientY - box.top,
        i = xs.findIndex((at) => Math.hypot(x - at, top - y) < radius);
      if (i >= 0 && !still.matches)
        held = { name: names[i], x: e.clientX, y: e.clientY };
    };
    const turn = (e: PointerEvent) => {
      if (!held || !radius) return;
      const orb = orbs[held.name],
        by = (e.clientX - held.x) / radius;
      orb.yaw += by;
      orb.push = Math.max(-6, Math.min(6, by * 30));
      orb.pitch = Math.max(
        -1.2,
        Math.min(1.2, orb.pitch + (e.clientY - held.y) / radius),
      );
      held.x = e.clientX;
      held.y = e.clientY;
    };
    const release = () => {
      held = null;
    };
    restart();
    host.addEventListener("pointerdown", grab);
    window.addEventListener("pointermove", turn);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("pointerdown", skip);
    window.addEventListener("keydown", skip);
    window.addEventListener("resize", restart);
    still.addEventListener("change", restart);
    return () => {
      cancelAnimationFrame(frame);
      host.removeEventListener("pointerdown", grab);
      window.removeEventListener("pointermove", turn);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("keydown", skip);
      window.removeEventListener("resize", restart);
      still.removeEventListener("change", restart);
    };
  }, []);
  return <canvas ref={ref} className="canvas" aria-hidden="true" />;
}
