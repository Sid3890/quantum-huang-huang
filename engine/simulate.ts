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
import { randomSource, sampleIndices } from "./random";
import { qber, expected, wilson } from "./statistics";

export interface Settings {
  count: number;
  eve: boolean;
  interception: number;
  noise: number;
  sample: number;
  threshold: number;
  seed?: number;
}
export const defaults: Settings = {
  count: 16,
  eve: true,
  interception: 100,
  noise: 0,
  sample: 25,
  threshold: 11,
};
export interface Totals {
  matches: number;
  errors: number;
  intercepted: number;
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
  const p = eve ? interception / 100 : 0,
    n = noise / 100;
  const photons: Photon[] = [],
    sifted: number[] = [];
  let errors = 0,
    intercepted = 0;
  for (let i = 0; i < count; i++) {
    const alice = prepare(randomBit(rng), randomBasis(rng));
    const resent = intercept(alice, p, rng);
    const bob = measure(resent ?? alice, randomBasis(rng), rng);
    const readout = applyNoise(bob.bit, n, rng);
    const match = alice.basis === bob.basis;
    const error = match && alice.bit !== readout;
    if (match) sifted.push(i);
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
      sampled: false,
      matches: sifted.length,
      errors,
      intercepted,
    });
  }
  const matches = sifted.length;
  const compared = Math.ceil((matches * sample) / 100);
  let sampleErrors = 0;
  for (const i of sampleIndices(sifted, compared, rng)) {
    photons[i].sampled = true;
    if (photons[i].error) sampleErrors++;
  }
  const remaining = matches - compared;
  const estimate = qber(sampleErrors, compared);
  const summary = {
    count,
    interception: eve ? interception : 0,
    noise,
    intercepted,
    matches,
    errors,
    compared,
    sampleErrors,
    remaining,
    estimate,
    actual: qber(errors, matches),
    expected: expected(p, n),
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
