import {
  prepare,
  randomBit,
  randomBasis,
  intercept,
  measure,
  applyNoise,
  type State,
  type Bit,
} from "./quantum";
import { randomSource } from "./random";
import { qber, expected, wilson } from "./statistics";

export interface Settings {
  count: number;
  eve: boolean;
  interception: number;
  noise: number;
  sample: number;
  threshold: number;
  seed?: number;
  /** Eve switched on or off from this photon (0-based) onward. */
  changes?: { at: number; eve: boolean }[];
}
export const defaults: Settings = {
  count: 100,
  eve: true,
  interception: 100,
  noise: 0,
  sample: 50,
  threshold: 11,
};
export interface Totals {
  matches: number;
  errors: number;
  intercepted: number;
  compared: number;
  sampleErrors: number;
}
export interface Photon extends Totals {
  id: number;
  alice: State;
  eve: State | null;
  bob: State;
  readout: Bit;
  match: boolean;
  error: boolean;
  sampled: boolean;
}
export function decision(
  rate: number | null,
  remaining: number,
  threshold: number,
) {
  if (rate === null) return "Insufficient sample";
  if (rate > threshold) return "Exchange aborted";
  if (!remaining) return "No bits left";
  return "Candidate key";
}
export function simulate(settings: Settings) {
  const { count, eve, interception, noise, sample, threshold, seed } = settings;
  const changes = settings.changes ?? [];
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > 100000 ||
    ![interception, noise, sample, threshold].every(
      (v) => v >= 0 && v <= 100,
    ) ||
    noise > 20
  )
    throw new RangeError("Invalid simulation settings");
  const rng = randomSource(seed);
  // The public sample has its own stream, so it can be chosen photon by photon
  // and a later Eve change leaves every earlier photon as it was.
  const pick = randomSource(
    seed === undefined ? undefined : (seed ^ 0x9e3779b9) >>> 0,
  );
  const n = noise / 100;
  const photons: Photon[] = [];
  let listening = eve,
    exposed = 0,
    matches = 0,
    errors = 0,
    intercepted = 0,
    compared = 0,
    sampleErrors = 0;
  for (let i = 0; i < count; i++) {
    for (const change of changes) if (change.at === i) listening = change.eve;
    if (listening) exposed++;
    const p = listening ? interception / 100 : 0;
    const alice = prepare(randomBit(rng), randomBasis(rng));
    const resent = intercept(alice, p, rng);
    const bob = measure(resent ?? alice, randomBasis(rng), rng);
    const readout = applyNoise(bob.bit, n, rng);
    const match = alice.basis === bob.basis;
    const error = match && alice.bit !== readout;
    const sampled = match && pick() < sample / 100;
    if (match) matches++;
    if (sampled) compared++;
    if (sampled && error) sampleErrors++;
    if (error) errors++;
    if (resent) intercepted++;
    photons.push({
      id: i + 1,
      alice,
      eve: resent,
      bob,
      readout,
      match,
      error,
      sampled,
      matches,
      errors,
      intercepted,
      compared,
      sampleErrors,
    });
  }
  const average = (interception * exposed) / count;
  const remaining = matches - compared;
  const estimate = qber(sampleErrors, compared);
  const summary = {
    count,
    interception: average,
    noise,
    intercepted,
    matches,
    errors,
    compared,
    sampleErrors,
    remaining,
    estimate,
    actual: qber(errors, matches),
    expected: expected(average / 100, n),
    interval: wilson(errors, matches),
    decision: decision(estimate, remaining, threshold),
  };
  return { settings, photons, summary };
}
export type Run = ReturnType<typeof simulate>;
export type Summary = Run["summary"];
export function keys(run: Run) {
  const kept = run.photons.filter((row) => row.match && !row.sampled);
  return {
    alice: kept.map((row) => row.alice.bit).join(""),
    bob: kept.map((row) => row.readout).join(""),
  };
}
