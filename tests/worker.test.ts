import { afterEach, it, vi, expect } from "vitest";
import { defaults, simulate } from "../engine/simulate";
import { experiments } from "../engine/experiments";
import { demoSteps, useSim } from "../state/playback";

afterEach(() => {
  vi.unstubAllGlobals();
  useSim.getState().reset();
});
it("dispatches history and batched statistics via worker messages", async () => {
  const postMessage = vi.fn();
  vi.stubGlobal("self", { postMessage });
  await import("../workers/engine.worker");
  const settings = { ...defaults, seed: 78 };
  self.onmessage!(new MessageEvent("message", { data: settings }));
  expect(postMessage).toHaveBeenLastCalledWith(simulate(settings));
  const cases = experiments[5].configs.map((c) => ({ ...c, seed: 987 }));
  self.onmessage!(new MessageEvent("message", { data: cases }));
  const summaries = postMessage.mock.lastCall![0];
  expect(summaries).toHaveLength(6);
  expect(summaries[5].actual).toBeCloseTo(25, 0);
  expect(summaries[5]).not.toHaveProperty("photons");
});
it("runs every demo scene, including pause, skip and replay", () => {
  const demo = [
    simulate({ ...defaults, eve: false }),
    simulate(defaults),
    simulate({ ...defaults, count: 10000 }),
  ];
  const { tick, toggle, skip, replay } = useSim.getState();
  useSim.setState({ demo, run: demo[0], status: "Running" });
  toggle();
  tick(5000);
  expect(useSim.getState().scene).toBe(0);
  skip();
  expect(useSim.getState().scene).toBe(1);
  replay();
  for (const [i, [index, stage, ms]] of demoSteps.entries()) {
    const now = useSim.getState();
    expect(now.scene).toBe(i);
    expect(now.stage).toBe(stage);
    expect(now.run).toBe(demo[index]);
    tick(ms);
  }
  expect(useSim.getState().status).toBe("Complete");
  expect(useSim.getState().sent).toBe(10000);
  const d = demoSteps.reduce((sum, s) => sum + s[2], 0);
  expect(d).toBeGreaterThanOrEqual(60000);
  expect(d).toBeLessThanOrEqual(90000);
});
it("discards a worker response if reset happens during computation", async () => {
  let finish = () => {};
  vi.stubGlobal(
    "Worker",
    class {
      onmessage!: (e: { data: unknown }) => void;
      postMessage() {
        finish = () => this.onmessage({ data: simulate(defaults) });
      }
      terminate() {}
    },
  );
  const job = useSim.getState().start();
  useSim.getState().reset();
  finish();
  await job;
  expect(useSim.getState().run).toBeNull();
  expect(useSim.getState().status).toBe("Ready");
});
