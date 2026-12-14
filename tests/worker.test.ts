import { afterEach, it, vi, expect } from "vitest";
import { defaults, simulate } from "../engine/simulate";
import { experiments } from "../engine/experiments";

afterEach(() => {
  vi.unstubAllGlobals();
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
