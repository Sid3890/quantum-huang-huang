import { afterEach, expect, it } from "vitest";
import { defaults, simulate } from "../engine/simulate";
import { useSim } from "../state/playback";
import { duration, frameAt, SLOW } from "../state/timeline";
import { notes } from "../components/story";

const sim = () => useSim.getState();
afterEach(() => useSim.setState(useSim.getInitialState(), true));
const trip = (i: number) => duration(sim().run!.photons[i], 100, false);

it("plays, pauses, resumes and finishes", () => {
  sim().toggle();
  expect(sim().status).toBe("running");
  sim().tick(trip(0) + 10);
  expect(sim().sent).toBe(1);
  sim().toggle();
  sim().tick(5000);
  expect(sim()).toMatchObject({ status: "paused", sent: 1 });
  sim().toggle();
  sim().tick(60000);
  expect(sim()).toMatchObject({ status: "done", sent: 500 });
});
it("sends exactly one photon per step", () => {
  for (let i = 1; i <= SLOW + 2; i++) {
    sim().step();
    sim().tick(60000);
    expect(sim()).toMatchObject({ status: "paused", sent: i });
  }
});
it("keeps every run short, however many photons it has", () => {
  for (const count of [20, 100, 1000]) {
    const { photons } = simulate({ ...defaults, count, seed: 5 });
    const total = photons.reduce((t, p) => t + duration(p, count, false), 0);
    expect(total).toBeLessThan(48000);
  }
});
it("applies Eve from the next photon and keeps earlier ones unchanged", () => {
  sim().configure({ eve: false, seed: 9 });
  sim().toggle();
  sim().tick(trip(0) + trip(1) + 10);
  const before = sim().run!;
  sim().setEve(true);
  const after = sim().run!;
  expect(sim()).toMatchObject({ status: "running", sent: 2 });
  expect(after.photons.slice(0, 3)).toEqual(before.photons.slice(0, 3));
  expect(after.settings.changes).toEqual([{ at: 3, eve: true }]);
  expect(after.photons[2].eve).toBeNull();
  expect(after.photons.slice(3).every((p) => p.eve)).toBe(true);
  // Changing back before another photon leaves replaces the first change.
  sim().setEve(false);
  expect(sim().run!.photons).toEqual(before.photons);
});
it("resets on a settings change and on demand", () => {
  sim().finish();
  expect(sim().status).toBe("done");
  sim().configure({ noise: 5 });
  expect(sim()).toMatchObject({ status: "idle", run: null, sent: 0 });
  sim().toggle();
  sim().reset();
  expect(sim().status).toBe("idle");
});
it("moves each photon from Alice to Bob and ends on Bob's angle", () => {
  const { photons } = simulate({ ...defaults, seed: 4 });
  for (const p of photons) {
    expect(frameAt(p, 0)).toMatchObject({ x: 0, angle: p.alice.angle });
    const end = frameAt(p, 30000);
    expect(end).toMatchObject({ phase: "read", x: 1 });
    expect((end.angle - p.bob.angle) % 180).toBeCloseTo(0);
    expect(frameAt(p, 5000)).toMatchObject({ phase: "eve", x: 0.5 });
  }
});
it("tells how every kind of photon ends", () => {
  const seen: Record<string, string> = {};
  for (const eve of [true, false])
    for (const p of simulate({ ...defaults, eve, noise: eve ? 0 : 20, seed: 3 })
      .photons) {
      const { ending, lines, who } = notes(p, "read", true);
      expect(who).toBeUndefined();
      expect(!!lines.Eve).toBe(eve);
      const kind = !p.match
        ? "lost"
        : !p.error
          ? "kept"
          : eve
            ? "eve"
            : "noise";
      seen[kind] ??= ending!;
      expect(ending).toBe(seen[kind]);
    }
  expect(seen).toEqual({
    lost: "Different filters. Thrown away.",
    kept: "Same filter. Kept.",
    eve: "Same filter, so it is kept. But the bit is wrong: Eve changed the light.",
    noise:
      "Same filter, so it is kept. But the bit is wrong: noise flipped it.",
  });
});
it("lets the photon rest against a filter before it turns", () => {
  const p = simulate({ ...defaults, seed: 4 }).photons.find(
    (p) => p.eve!.angle !== p.alice.angle,
  )!;
  expect(frameAt(p, 5500)).toMatchObject({
    phase: "eve",
    angle: p.alice.angle,
    settled: false,
  });
  expect(frameAt(p, 8000).settled).toBe(true);
});
