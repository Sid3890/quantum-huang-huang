import { it, expect, vi, afterEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Comparison, Outcome } from "@/components/Comparison";
import { Controls } from "@/components/Controls";
import { Analytics } from "@/components/Analytics";
import { useSim, type View } from "@/state/playback";
import { simulate, defaults, keys } from "@/engine/simulate";
vi.mock("@/state/playback", async (original) => {
  const actual = await original<typeof import("@/state/playback")>();
  const read = (
    selector: (state: ReturnType<typeof actual.useSim.getState>) => unknown,
  ) => selector(actual.useSim.getState());
  return { ...actual, useSim: Object.assign(read, actual.useSim) };
});
afterEach(() => useSim.getState().reset());
const run = simulate({ ...defaults, count: 128, seed: 42 });
const pair = keys(run);
function render(view: View, stage: number) {
  useSim.setState({
    view,
    stage,
    settings: run.settings,
    run,
    sent: stage >= 5 ? 128 : 0,
  });
  return renderToStaticMarkup(
    <>
      <Controls />
      <Outcome />
      <Comparison />
    </>,
  );
}
it("restricts output keys and experiment settings to the selected perspective", () => {
  expect(pair.alice).not.toEqual(pair.bob);
  const alice = render("Alice", 7),
    bob = render("Bob", 7),
    eve = render("Eve", 7);
  expect(alice).toContain(pair.alice);
  expect(alice).not.toContain(pair.bob);
  expect(bob).toContain(pair.bob);
  expect(bob).not.toContain(pair.alice);
  for (const markup of [alice, bob, eve]) {
    expect(markup).not.toContain("Across all kept bits");
    expect(markup).not.toContain("Photons Eve intercepts");
  }
  expect(eve).not.toContain(pair.alice);
  expect(eve).not.toContain(pair.bob);
  expect(renderToStaticMarkup(<Analytics />)).toBe("");
  expect(render("Observer", 7)).toContain(pair.bob);
});
it("hides unrevealed polarizations and limits rendered photon count", () => {
  expect(render("Bob", 3)).not.toContain("basis ·");
  expect(render("Alice", 3)).toContain("basis ·");
  const table = render("Observer", 5);
  expect(table).toContain("Inspect photon 32 ");
  expect(table).not.toContain("Inspect photon 33 ");
  expect(table).not.toContain(pair.alice);
  expect(table).not.toContain("Alice and Bob compared");
});
