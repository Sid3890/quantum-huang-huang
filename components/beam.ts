import { lightColor, type Inks } from "./palette";

/** How far each strand swings, compared with the widest one. */
const STRANDS = [1, 0.87, 0.74, 0.61, 0.48, 0.35, 0.2, -0.25, -0.5, -0.75];

export interface Beam {
  /** Centers of Alice, Eve and Bob. */
  xs: [number, number, number];
  y: number;
  swing: number;
  flow: number;
  time: number;
  /** How badly Eve disturbs the light, 0 to 1. */
  damage: number;
  /** Channel noise, 0 to 1. */
  noise: number;
  grow: number;
  /** The angle of the photon in flight, and how strongly the beam follows it. */
  focus: number;
  hold: number;
}

/**
 * Light at four angles, each family of strands swinging in its own plane. Seen
 * slightly from the side, so 0 degrees swings toward us and 90 swings up.
 * Past Eve the weave frays.
 */
export function drawBeam(
  ctx: CanvasRenderingContext2D,
  beam: Beam,
  inks: Inks,
) {
  const { xs, y, swing, flow, time, grow, focus, hold, noise } = beam;
  for (const side of [0, 1]) {
    const length = xs[side + 1] - xs[side],
      steps = Math.min(100, Math.max(50, Math.round(length / 5))),
      end = Math.min(1, Math.max(0, grow * 2 - side)),
      fray = side ? beam.damage : 0;
    if (!end) continue;
    for (let f = 0; f < 4; f++) {
      const angle = f * 45,
        a = (angle * Math.PI) / 180,
        toward = Math.cos(a),
        up = Math.sin(a),
        off = Math.abs(((focus - angle + 270) % 180) - 90) / 45,
        near = Math.max(0, 1 - off);
      const point = (v: number, strand: number, k: number) => {
        // Each family swells in turn along the beam.
        const turn = Math.sin((v + side) * 4.2 - time * 0.45 + f * 1.57),
          idle = 0.45 + 0.65 * turn * turn,
          weight = idle + ((near ? 0.35 + near * 0.8 : 0.16) - idle) * hold,
          loose =
            fray *
            (k * 1.9 + f * 1.3 + 1.1 * Math.sin(v * 9 + k * 2.3 + time * 0.8)),
          d =
            swing *
            Math.pow(Math.sin(Math.PI * v), 0.8) *
            strand *
            weight *
            (Math.sin(v * Math.PI * 5 - flow + f * 0.8 + loose) +
              noise * 0.35 * Math.sin(v * 190 + k * 5 + f * 3 + flow * 4));
        return [
          xs[side] + v * length + d * toward * 0.5,
          y - d * up + d * toward * 0.25,
        ] as const;
      };
      const last = Math.floor(steps * end);

      // The field: short lines from the axis out to the widest strand.
      ctx.beginPath();
      for (let i = 2; i <= last; i += 2) {
        const v = i / steps;
        if (fray && Math.sin(i * 12.9 + f * 4.1) < fray * 1.4 - 1) continue;
        ctx.moveTo(xs[side] + v * length, y);
        ctx.lineTo(...point(v, 1, 0));
      }
      ctx.strokeStyle = lightColor(inks, angle);
      ctx.globalAlpha =
        (fray ? 0.12 : 0.26) * (1 - hold * 0.3) * (1 - hold * 0.6 * (1 - near));
      ctx.lineWidth = 0.8;
      ctx.stroke();

      STRANDS.forEach((strand, k) => {
        const eve = fray > 0.1 && k % 3 === 1,
          swapped = fray > 0.4 && k % 2 === 0 && k > 0;
        ctx.beginPath();
        let pen = false;
        for (let i = 0; i <= last; i++) {
          const v = i / steps;
          if (
            fray &&
            Math.sin(v * 27 + k * 11 + f * 5 - time * 1.1) > 1.05 - fray * 0.42
          ) {
            pen = false;
            continue;
          }
          const at = point(v, strand, k);
          if (pen) ctx.lineTo(...at);
          else ctx.moveTo(...at);
          pen = true;
        }
        ctx.strokeStyle = eve
          ? inks.eve
          : lightColor(inks, swapped ? angle + 45 * (k % 4) : angle);
        ctx.globalAlpha =
          (k === 0 ? 0.95 : strand > 0 ? 0.5 : 0.28) *
          // Steps back while one photon is explained.
          (1 - hold * 0.3) *
          (1 - hold * 0.55 * (1 - near));
        ctx.lineWidth = k === 0 ? 1.7 - fray * 0.5 : 0.9;
        ctx.stroke();
      });
    }
  }
  ctx.globalAlpha = 1;
}
