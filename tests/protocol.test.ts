import { it, expect, describe } from "vitest";
import { randomSource } from "../engine/random";
import { prepare, measure, probability } from "../engine/quantum";
import { defaults, simulate, keys, decision } from "../engine/simulate";
import { expected, qber, wilson } from "../engine/statistics";

it("maps four states and collapses to a repeatable measurement", () => {
  const rng = randomSource(123);
  for (const [basis, bit, angle, ket] of [
    ["Z", 0, 0, "|0⟩"],
    ["Z", 1, 90, "|1⟩"],
    ["X", 0, 45, "|+⟩"],
    ["X", 1, 135, "|−⟩"],
  ] as const) {
    const state = prepare(bit, basis);
    expect(state).toMatchObject({ angle, ket });
    expect(probability(state, basis, bit)).toBe(1);
    expect(measure(state, basis, rng)).toBe(state);
    const other = basis === "Z" ? "X" : "Z";
    let ones = 0;
    for (let i = 0; i < 20000; i++) ones += measure(state, other, rng).bit;
    expect(Math.abs(ones / 20000 - 0.5)).toBeLessThan(0.015);
    const collapsed = measure(state, other, rng);
    expect(measure(collapsed, other, rng)).toBe(collapsed);
  }
});
describe("sifting, independent flips and intercept-resend", () => {
  it.each([
    [0, 0, 0],
    [100, 0, 25],
    [50, 0, 12.5],
    [0, 5, 5],
    [100, 20, 35],
    [50, 10, 20],
  ])("%i%% interception and %i%% noise", (p, n, target) => {
    const run = simulate({
      ...defaults,
      count: 100000,
      eve: p > 0,
      interception: p,
      noise: n,
      seed: 34,
    });
    const s = run.summary;
    expect(Math.abs(s.matches - 50000)).toBeLessThan(1000);
    expect(s.expected).toBeCloseTo(target);
    expect(Math.abs(s.actual! - target)).toBeLessThan(0.8);
    if (!p && !n) expect(s.errors).toBe(0);
    expect(Math.abs(s.compared / s.matches - 0.5)).toBeLessThan(0.02);
    expect(s.remaining + s.compared).toBe(s.matches);
    const kept = run.photons.filter((r) => r.match && !r.sampled);
    expect(keys(run)).toEqual({
      alice: kept.map((r) => r.alice.bit).join(""),
      bob: kept.map((r) => r.readout).join(""),
    });
    expect(s.estimate).toBe(
      qber(run.photons.filter((r) => r.sampled && r.error).length, s.compared),
    );
  });
});
it("handles tiny keys, empty samples and threshold boundaries", () => {
  expect(qber(0, 0)).toBeNull();
  expect(wilson(0, 0)).toBeNull();
  expect(wilson(0, 100)![1]).toBeCloseTo(3.7, 1);
  expect(expected(1, 0)).toBe(25);
  expect(decision(null, 5, 11)).toBe("Insufficient sample");
  expect(decision(11, 1, 11)).toBe("Candidate key");
  expect(decision(12, 1, 11)).toBe("Exchange aborted");
  expect(
    simulate({ ...defaults, seed: 1, sample: 0 }).summary.estimate,
  ).toBeNull();
  for (let seed = 0; seed < 16; seed++) {
    const { summary } = simulate({ ...defaults, seed, count: 1 });
    expect(summary.remaining + summary.compared).toBeLessThanOrEqual(1);
    expect(summary.decision).not.toBe("Candidate key");
  }
});
it("gives the same run for the same seed and Eve changes", () => {
  const settings = {
    ...defaults,
    count: 100,
    seed: 3,
    changes: [{ at: 40, eve: false }],
  };
  const run = simulate(settings);
  expect(run).toEqual(simulate(settings));
  expect(run.summary.intercepted).toBe(40);
  expect(run.summary.interception).toBe(40);
  expect(run.photons.slice(0, 40)).toEqual(
    simulate({ ...defaults, count: 100, seed: 3 }).photons.slice(0, 40),
  );
});
it("matches the required ranges at 10,000 photons", () => {
  const clean = simulate({ ...defaults, count: 10000, eve: false, seed: 1 });
  const spied = simulate({ ...defaults, count: 10000, seed: 1 });
  expect(clean.summary.actual).toBe(0);
  expect(clean.summary.estimate).toBe(0);
  expect(spied.summary.actual).toBeGreaterThan(23);
  expect(spied.summary.actual).toBeLessThan(27);
  expect(Math.abs(spied.summary.matches - 5000)).toBeLessThan(200);
});
