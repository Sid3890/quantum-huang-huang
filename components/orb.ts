import { lightColor, type Inks } from "./palette";

const TAU = Math.PI * 2;
const POINTS = 3600;
const LENS = 0.42;

/** Evenly scattered points on a unit sphere. */
const cloud = Array.from({ length: POINTS }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / POINTS,
    r = Math.sqrt(1 - y * y),
    a = i * Math.PI * (3 - Math.sqrt(5));
  return [Math.cos(a) * r, y, Math.sin(a) * r] as const;
});
const circle = (at: (a: number) => readonly [number, number, number]) =>
  Array.from({ length: 61 }, (_, i) => at((i / 60) * TAU));
const contours = [
  ...[-0.66, -0.33, 0, 0.33, 0.66].map((y) => {
    const r = Math.sqrt(1 - y * y);
    return circle((a) => [Math.cos(a) * r, y, Math.sin(a) * r]);
  }),
  ...Array.from({ length: 6 }, (_, i) => {
    const turn = (i * Math.PI) / 6;
    return circle((a) => [
      Math.cos(a) * Math.cos(turn),
      Math.sin(a),
      Math.cos(a) * Math.sin(turn),
    ]);
  }),
];

/** Four depths, the passing photon, and specks of the four lights. Reused every frame. */
const groups: number[][] = Array.from({ length: 9 }, () => []);
const PULSE = 4,
  SPECKS = 5;

export interface Orb {
  x: number;
  y: number;
  r: number;
  yaw: number;
  pitch: number;
  /** Lean of the measuring ring. */
  lean: number;
  ink: string;
  /** 0 is absent, 1 is solid. */
  show: number;
  /** How much it blocks the beam behind it, 0 to 1. Dimming does not change this. */
  solid: number;
  /** 0 to 1 while pointed at. */
  lit: number;
  /** 0 to 1 while the orb draws itself. */
  grow: number;
  /** Scatters the four colors of light over the surface. */
  specks: boolean;
  /** Angle of the filter in the lens. */
  filter: number;
  /** A photon's color sweeping across, 0 to 1. */
  pulse: { color: string; t: number } | null;
  time: number;
}

/** Draws the far half, or the near half with the lens. The beam goes between. */
export function drawOrb(
  ctx: CanvasRenderingContext2D,
  orb: Orb,
  inks: Inks,
  near: boolean,
) {
  const { x, y, r, show, lit, grow, ink, time, pulse } = orb;
  if (grow <= 0) return;
  const cy = Math.cos(orb.yaw),
    sy = Math.sin(orb.yaw),
    cp = Math.cos(orb.pitch),
    sp = Math.sin(orb.pitch);
  const stroke = (color: string, alpha: number, width: number) => {
    ctx.strokeStyle = color;
    ctx.globalAlpha = Math.min(1, alpha) * show;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.globalAlpha = 1;
  };

  if (near) drawLens(ctx, orb, inks);

  // Contour lines. They trace themselves as the orb grows.
  ctx.beginPath();
  const reach = Math.ceil(60 * grow);
  for (const ring of contours) {
    let pen = false;
    for (let i = 0; i <= reach; i++) {
      const [px, py, pz] = ring[i];
      const x1 = px * cy + pz * sy,
        z1 = pz * cy - px * sy,
        y2 = py * cp - z1 * sp,
        z2 = py * sp + z1 * cp;
      if (z2 > 0 !== near || (near && Math.hypot(x1, y2) < LENS)) {
        pen = false;
        continue;
      }
      if (pen) ctx.lineTo(x + x1 * r, y + y2 * r);
      else ctx.moveTo(x + x1 * r, y + y2 * r);
      pen = true;
    }
  }
  stroke(ink, near ? 0.26 + lit * 0.3 : 0.1 + lit * 0.08, 0.7);

  // Points, grouped by depth so the paint changes only a few times.
  for (const g of groups) g.length = 0;
  const front = pulse ? pulse.t * 2.6 - 1.3 : 9,
    // Bigger orbs get more and larger points, so they always look solid.
    shown = Math.min(POINTS, 780 + r * 11.5) * grow,
    grain = 0.75 + r / 230;
  // The far side needs only half of them.
  for (let i = 0; i < shown; i += near ? 1 : 2) {
    const [px, py, pz] = cloud[(i * 1427) % POINTS];
    const z1 = pz * cy - px * sy,
      z2 = py * sp + z1 * cp;
    if (z2 > 0 !== near) continue;
    const x1 = px * cy + pz * sy,
      y2 = py * cp - z1 * sp;
    if (near && x1 * x1 + y2 * y2 < LENS * LENS) continue;
    const depth = Math.abs(z2),
      // A slow swell runs over the surface.
      swell = 0.85 + 0.45 * Math.sin(py * 8 + px * 4 - time * 1.3),
      size =
        (near ? 0.85 + depth * 0.75 : 0.8) * swell * grain * (1 + lit * 0.25);
    groups[
      Math.abs(x1 - front) < 0.17
        ? PULSE
        : orb.specks && i % 6 === 0
          ? SPECKS + ((i / 6) % 4)
          : Math.min(3, Math.floor(depth * 4))
    ].push(x + x1 * r - size / 2, y + y2 * r - size / 2, size);
  }
  groups.forEach((g, i) => {
    if (!g.length) return;
    ctx.fillStyle =
      i >= SPECKS
        ? lightColor(inks, (i - SPECKS) * 45)
        : i === PULSE
          ? pulse!.color
          : ink;
    ctx.globalAlpha =
      show *
      (i >= PULSE ? (near ? 1 : 0.5) : near ? 1 - i * 0.12 : 0.5 - i * 0.09);
    for (let k = 0; k < g.length; k += 3)
      ctx.fillRect(g[k], g[k + 1], g[k + 2], g[k + 2]);
  });
  ctx.globalAlpha = 1;

  drawRing(ctx, orb, near, stroke);
}

/** A graduated ring around the orb, like the scale on an instrument. */
function drawRing(
  ctx: CanvasRenderingContext2D,
  { x, y, r, lean, yaw, grow, ink, lit, show }: Orb,
  near: boolean,
  stroke: (color: string, alpha: number, width: number) => void,
) {
  const cl = Math.cos(lean),
    sl = Math.sin(lean),
    flat = 0.3;
  const at = (a: number, k: number) => {
    const ex = Math.cos(a) * r * k,
      ey = Math.sin(a) * r * k * flat;
    return [x + ex * cl - ey * sl, y + ex * sl + ey * cl] as const;
  };
  const from = near ? 0 : Math.PI,
    marks = 45;
  ctx.beginPath();
  for (let i = 0; i <= 48 * grow; i++)
    ctx.lineTo(...at(from + (i / 48) * Math.PI, 1.3));
  stroke(ink, near ? 0.7 : 0.25, 0.9);
  ctx.beginPath();
  const turn = yaw * 0.5;
  for (let i = 0; i < marks * 2 * grow; i++) {
    const a = ((((i / marks) * Math.PI + turn) % TAU) + TAU) % TAU;
    if (a < Math.PI !== near) continue;
    ctx.moveTo(...at(a, 1.3));
    ctx.lineTo(...at(a, i % 10 === 0 ? 1.37 : i % 5 === 0 ? 1.345 : 1.325));
  }
  stroke(ink, (near ? 0.6 : 0.2) + lit * 0.3, 0.9);
  if (grow < 1) return;
  for (const offset of [0, Math.PI]) {
    const a = (((yaw * -1.2 + offset) % TAU) + TAU) % TAU;
    if (a < Math.PI !== near) continue;
    ctx.beginPath();
    ctx.arc(...at(a, 1.3), near ? 3 : 1.8, 0, TAU);
    ctx.fillStyle = ink;
    ctx.globalAlpha = show * (near ? 1 : 0.5);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

/** The filter: a ruled disc. Its two heavy lines are the angles it lets through. */
function drawLens(ctx: CanvasRenderingContext2D, orb: Orb, inks: Inks) {
  const { x, y, r, show, grow, ink, filter, time } = orb;
  const R = r * LENS * Math.min(1, grow * 1.4),
    squash = 0.95 + 0.05 * Math.cos(time * 0.5);
  const solid = Math.max(0, (orb.solid - 0.25) / 0.75);
  const px = (a: number, k: number) => x + Math.cos(a) * k * squash,
    py = (a: number, k: number) => y - Math.sin(a) * k;
  ctx.beginPath();
  ctx.ellipse(x, y, R * squash, R, 0, 0, TAU);
  ctx.fillStyle = inks.bg;
  ctx.globalAlpha = solid;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.9 * show;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU + (filter * Math.PI) / 180;
    ctx.moveTo(px(a, R), py(a, R));
    ctx.lineTo(
      px(a, R * (i % 6 ? 0.94 : 0.87)),
      py(a, R * (i % 6 ? 0.94 : 0.87)),
    );
  }
  ctx.globalAlpha = 0.6 * show;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  if (solid > 0)
    for (const angle of [filter, filter + 90]) {
      const a = (angle * Math.PI) / 180,
        color = lightColor(inks, angle),
        inner = R * 0.8;
      ctx.strokeStyle = color;
      ctx.beginPath();
      for (let n = -5; n <= 5; n++) {
        if (!n) continue;
        const off = (n / 6) * inner,
          half = Math.sqrt(inner * inner - off * off);
        const cx = -Math.sin(a) * off,
          cy = Math.cos(a) * off,
          dx = Math.cos(a) * half,
          dy = Math.sin(a) * half;
        ctx.moveTo(x + (cx - dx) * squash, y - (cy - dy));
        ctx.lineTo(x + (cx + dx) * squash, y - (cy + dy));
      }
      ctx.globalAlpha = 0.3 * solid;
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px(a + Math.PI, inner), py(a + Math.PI, inner));
      ctx.lineTo(px(a, inner), py(a, inner));
      ctx.globalAlpha = solid;
      ctx.lineWidth = Math.max(2, r * 0.022);
      ctx.stroke();
    }
  ctx.globalAlpha = 1;
}
