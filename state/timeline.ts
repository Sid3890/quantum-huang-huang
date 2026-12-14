import type { Photon } from "../engine/simulate";

/** The first photons play slowly enough to follow. The rest stream past. */
export const SLOW = 2;
const STREAM = 6000;
// Long enough to read the caption at each stop.
const DIRECT = 2600,
  TO_EVE = 2400,
  RESEND = 1600,
  COLLAPSE = 700,
  PAUSE = 1800,
  READ = 2400;

export type Phase = "out" | "eve" | "resend" | "bob" | "read";
/** The three states a photon passes through. */
export type Cast = Pick<Photon, "alice" | "eve" | "bob">;
export interface Frame {
  phase: Phase;
  /** 0 is Alice, 1 is Bob. */
  x: number;
  angle: number;
}
export const isSlow = (index: number, stepping: boolean) =>
  stepping || index < SLOW;
export const flightTime = (p: Cast) =>
  (p.eve ? TO_EVE + COLLAPSE + PAUSE + RESEND : DIRECT) + COLLAPSE + READ;
export const duration = (p: Photon, count: number, stepping: boolean) =>
  isSlow(p.id - 1, stepping)
    ? flightTime(p)
    : Math.min(400, STREAM / (count - SLOW));

function turn(from: number, to: number, t: number) {
  // Polarization repeats every 180 degrees, so take the shorter way round.
  const by = ((((to - from) % 180) + 270) % 180) - 90;
  return from + by * (1 - (1 - Math.min(1, t)) ** 3);
}
export function frameAt(p: Cast, ms: number): Frame {
  let t = ms,
    start = 0,
    angle = p.alice.angle;
  if (p.eve) {
    if (t < TO_EVE) return { phase: "out", x: (t / TO_EVE) * 0.5, angle };
    t -= TO_EVE;
    if (t < COLLAPSE + PAUSE)
      return {
        phase: "eve",
        x: 0.5,
        angle: turn(angle, p.eve.angle, t / COLLAPSE),
      };
    t -= COLLAPSE + PAUSE;
    start = 0.5;
    angle = p.eve.angle;
  }
  const travel = p.eve ? RESEND : DIRECT;
  if (t < travel)
    return {
      phase: p.eve ? "resend" : "out",
      x: start + (t / travel) * (1 - start),
      angle,
    };
  t -= travel;
  return {
    phase: t < COLLAPSE ? "bob" : "read",
    x: 1,
    angle: turn(angle, p.bob.angle, t / COLLAPSE),
  };
}
