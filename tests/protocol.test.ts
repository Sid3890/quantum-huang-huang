import { it, expect, describe } from "vitest";
import { randomSource } from "../engine/random";
import { prepare, measure, probability } from "../engine/quantum";
import { defaults, simulate, keys, decision } from "../engine/simulate";
import { expected, qber, wilson } from "../engine/statistics";
import { access } from "../engine/visibility";
import { useSim, demoSteps } from "../state/playback";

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
    expect(s.compared).toBe(Math.ceil(s.matches / 4));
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
    expect(summary.remaining).toBe(0);
    expect(summary.decision).not.toBe("Candidate key");
  }
});
it("limits participant visibility before and after disclosure", () => {
  const run = simulate({ ...defaults, seed: 12, count: 128 });
  const hidden = run.photons.find((r) => r.match && !r.sampled)!;
  const shared = run.photons.find((r) => r.sampled)!;
  expect(access(hidden, "Bob", 4, 128).aliceBasis).toBe(false);
  expect(access(hidden, "Alice", 7, 128).bobBit).toBe(false);
  expect(access(hidden, "Eve", 7, 128).aliceBit).toBe(false);
  expect(access(shared, "Bob", 6, 128).aliceBit).toBe(true);
  expect(access(hidden, "Observer", 4, 0).eve).toBe(false);
});
it("pauses, resumes, seeks, replays the same event history and resets", () => {
  const run = simulate({ ...defaults, seed: 3 });
  expect(run).toEqual(simulate({ ...defaults, seed: 3 }));
  useSim.setState({ run, status: "Running", stage: 4 });
  const { tick, toggle, jump, replay, reset } = useSim.getState();
  tick(1550);
  toggle();
  tick(1600);
  expect(useSim.getState().sent).toBe(1);
  toggle();
  tick(1600);
  expect(useSim.getState().sent).toBe(2);
  jump(6);
  jump(2);
  replay();
  expect(useSim.getState().run).toBe(run);
  expect(useSim.getState().stage).toBe(1);
  reset();
  expect(useSim.getState().run).toBeNull();
  expect(demoSteps.reduce((t, v) => t + v[2], 0)).toBeGreaterThan(60000);
});
