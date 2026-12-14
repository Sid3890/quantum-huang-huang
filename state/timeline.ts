import type { Photon } from "../engine/simulate";

/** The first photons play slowly enough to follow. The rest stream past. */
export const SLOW = 2;
const STREAM = 6000;
// Each stop lasts long enough to read its caption and still watch the photon.
const DIRECT = 4800,
  TO_EVE = 4500,
  RESEND = 3500,
  COLLAPSE = 1000,
  // The photon rests against the filter before it turns, so both can be seen.
  MEET = 1400,
  PAUSE = 3100,
  READ = 4100;

export type Phase = "out" | "eve" | "resend" | "bob" | "read";
/** The three states a photon passes through. */
export type Cast = Pick<Photon, "alice" | "eve" | "bob">;
export interface Frame {
  phase: Phase;
  /** 0 is Alice, 1 is Bob. */
  x: number;
  angle: number;
  /** At a filter, whether the photon has finished turning to fit it. */
  settled: boolean;
}
export const isSlow = (index: number, stepping: boolean) =>
  stepping || index < SLOW;
export const flightTime = (p: Cast) =>
  (p.eve ? TO_EVE + MEET + COLLAPSE + PAUSE + RESEND : DIRECT) +
  MEET +
  COLLAPSE +
  READ;
export const duration = (p: Photon, count: number, stepping: boolean) =>
  isSlow(p.id - 1, stepping)
    ? flightTime(p)
    : Math.min(400, STREAM / (count - SLOW));

function turn(from: number, to: number, t: number) {
  // Polarization repeats every 180 degrees, so take the shorter way round.
  const by = ((((to - from) % 180) + 270) % 180) - 90;
  return from + by * (1 - (1 - Math.min(1, Math.max(0, t))) ** 3);
}
export function frameAt(p: Cast, ms: number): Frame {
  let t = ms,
    start = 0,
    angle = p.alice.angle;
  if (p.eve) {
    if (t < TO_EVE)
      return { phase: "out", x: (t / TO_EVE) * 0.5, angle, settled: false };
    t -= TO_EVE;
    if (t < MEET + COLLAPSE + PAUSE)
      return {
        phase: "eve",
        x: 0.5,
        angle: turn(angle, p.eve.angle, (t - MEET) / COLLAPSE),
        settled: t >= MEET + COLLAPSE,
      };
    t -= MEET + COLLAPSE + PAUSE;
    start = 0.5;
    angle = p.eve.angle;
  }
  const travel = p.eve ? RESEND : DIRECT;
  if (t < travel)
    return {
      phase: p.eve ? "resend" : "out",
      x: start + (t / travel) * (1 - start),
      angle,
      settled: false,
    };
  t -= travel;
  const settled = t >= MEET + COLLAPSE;
  return {
    phase: settled ? "read" : "bob",
    x: 1,
    angle: turn(angle, p.bob.angle, (t - MEET) / COLLAPSE),
    settled,
  };
}
