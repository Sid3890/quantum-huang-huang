import type { Photon } from "../engine/simulate";

/** The first photons play slowly enough to follow. The rest stream past. */
export const SLOW = 3;
const STREAM = 6000;
const TRAVEL = 900,
  TO_EVE = 450,
  COLLAPSE = 400,
  PAUSE = 300,
  READ = 700;

export type Phase = "out" | "eve" | "resend" | "bob" | "read";
export interface Frame {
  phase: Phase;
  /** 0 is Alice, 1 is Bob. */
  x: number;
  angle: number;
}
export const isSlow = (index: number, stepping: boolean) =>
  stepping || index < SLOW;
const slowTime = (p: Photon) =>
  (p.eve ? TO_EVE + COLLAPSE + PAUSE + TRAVEL : TRAVEL) + COLLAPSE + READ;
export const duration = (p: Photon, count: number, stepping: boolean) =>
  isSlow(p.id - 1, stepping)
    ? slowTime(p)
    : Math.min(400, STREAM / (count - SLOW));

function turn(from: number, to: number, t: number) {
  // Polarization repeats every 180 degrees, so take the shorter way round.
  const by = ((((to - from) % 180) + 270) % 180) - 90;
  return from + by * (1 - (1 - Math.min(1, t)) ** 3);
}
export function frameAt(p: Photon, ms: number): Frame {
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
  if (t < TRAVEL)
    return {
      phase: p.eve ? "resend" : "out",
      x: start + (t / TRAVEL) * (1 - start),
      angle,
    };
  t -= TRAVEL;
  return {
    phase: t < COLLAPSE ? "bob" : "read",
    x: 1,
    angle: turn(angle, p.bob.angle, t / COLLAPSE),
  };
}
