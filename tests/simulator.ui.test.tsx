import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import Page from "@/app/page";
import { simulate, type Settings } from "@/engine/simulate";
import { demoSteps, useSim } from "@/state/playback";

vi.mock("@/state/compute", () => ({
  compute: async (settings: Settings | Settings[]) =>
    Array.isArray(settings)
      ? settings.map((c) => simulate({ ...c, seed: 42 }).summary)
      : simulate({ ...settings, seed: 42 }),
}));

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn(() => 1),
  );
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useSim.setState(useSim.getInitialState(), true);
  vi.unstubAllGlobals();
});
const field = (name: string) => screen.getByLabelText(name);
const click = async (el: HTMLElement) => {
  await act(async () => {
    fireEvent.click(el);
  });
};
const press = (label: string) =>
  click(screen.getByText(label, { selector: "button" }));
const tick = (ms: number) => act(() => useSim.getState().tick(ms));
const change = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const flight = () => document.querySelector<HTMLElement>(".flight");
const caption = () => document.querySelector(".caption")?.textContent;

it("lets the user inspect the first step without starting playback", async () => {
  render(<Page />);
  await click(field("Pick bits"));
  expect(screen.queryByText("Resume")).toBeTruthy();
  expect(document.querySelectorAll(".cells b")).toHaveLength(16);
  await click(field("Next step"));
  expect(document.querySelectorAll(".cells span")).toHaveLength(16);
  await click(field("Next step"));
  expect(document.querySelectorAll(".cells .wheel")).toHaveLength(16);
  await click(field("Previous step"));
  expect(document.querySelectorAll(".cells .wheel")).toHaveLength(0);
});

it("shows the first photon on entry, then stops at Eve, resends and pauses", async () => {
  render(<Page />);
  await click(field("Send"));
  expect(flight()?.style.left).toBe("14%");
  await press("Resume");
  tick(600);
  expect(flight()?.style.left).toBe("50%");
  expect(flight()?.classList.contains("measuring")).toBe(true);
  const initial = document
    .querySelector(".flight .wheel")
    ?.getAttribute("title");
  expect(initial).toContain(useSim.getState().run!.photons[0].alice.ket);
  await press("Pause");
  expect(document.querySelector(".channel")?.getAttribute("data-status")).toBe(
    "Paused",
  );
  const frozen = flight()?.style.transform;
  tick(500);
  expect(flight()?.style.transform).toBe(frozen);
  expect(flight()?.style.left).toBe("50%");
  await press("Resume");
  tick(500);
  expect(parseFloat(flight()!.style.left)).toBeGreaterThan(50);
  expect(
    document.querySelector(".flight .wheel")?.getAttribute("title"),
  ).toContain(useSim.getState().run!.photons[0].eve!.ket);
  tick(400);
  expect(caption()).toContain("#1");
  await press("Reset");
  expect(flight()).toBeNull();
});

it("runs every scene, shows both channels and restores the original controls", async () => {
  let now = 0;
  let boundary = 0;
  let serial = 0;
  const callbacks = new Map<number, FrameRequestCallback>();
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callbacks.set(++serial, callback);
    return serial;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => callbacks.delete(id));
  render(<Page />);
  change("Number of photons", "32");
  change("Animation speed", "2×");
  await press("Watch the demo");
  for (const [index, [, stage, time]] of demoSteps.entries()) {
    expect(caption()).toContain("Demo " + (index + 1) + "/14");
    expect(!!document.querySelector(".participant.Eve")).toBe(index >= 8);
    expect(!!document.querySelector(".communicating")).toBe(
      stage === 5 || stage === 6,
    );
    if (index === 6) expect(caption()).toContain("Across all kept bits: 0.00%");
    if (index === 13) {
      expect(caption()).toContain("Someone may be listening");
      expect(useSim.getState().sent).toBe(10000);
    }
    boundary += time;
    act(() => {
      while (now < boundary) {
        now += 17;
        const batch = [...callbacks.values()];
        callbacks.clear();
        for (const callback of batch) callback(now);
      }
    });
  }
  expect(screen.getByText("Complete")).toBeTruthy();
  expect(now).toBeGreaterThanOrEqual(75000);
  expect(now).toBeLessThan(75017);
  await click(field("Replay demo"));
  await press("Pause");
  await press("Skip");
  expect(caption()).toContain("2/14");
  await press("Exit demo");
  expect((field("Number of photons") as HTMLSelectElement).value).toBe("32");
  expect((field("Animation speed") as HTMLSelectElement).value).toBe("2×");
}, 15000);

it("preserves a paused run when switching views and tabs", async () => {
  render(<Page />);
  await click(field("Eve mode"));
  expect(document.querySelector(".participant.Eve")).toBeNull();
  await press("Send photons");
  tick(400);
  await press("Experiments");
  tick(5000);
  await press("Simulator");
  expect(screen.getByText("Resume")).toBeTruthy();
  act(() => useSim.setState({ view: "Bob" }));
  expect(document.querySelector(".cells")).toBeNull();
  await press("Return to observer controls");
  expect(document.querySelector(".cells")).toBeTruthy();
  await click(field("Expand channel"));
  fireEvent.keyDown(window, { key: "Escape" });
  expect(document.querySelector(".expanded")).toBeNull();
});

it("can inspect the last page and open a photon during a fast run", async () => {
  render(<Page />);
  change("Number of photons", "Custom");
  change("Custom photon count", "75");
  await press("Advanced settings");
  change("Kept bits used for the check", "50");
  await click(field("Educational seed"));
  await press("Done");
  await click(field("Fast simulation"));
  await press("Send photons");
  tick(850);
  expect(screen.queryByText("Complete")).toBeTruthy();
  expect(useSim.getState().run?.summary.count).toBe(75);
  await click(field("Next page"));
  await click(field("Next page"));
  await click(field("Inspect photon 75 Photon"));
  expect(document.querySelector("dialog[open]")?.textContent).toContain(
    "Photon #75",
  );
  await click(field("Close"));
  expect(document.querySelector("dialog")).toBeNull();
});

it("checks a playground prediction and resets it after a basis change", async () => {
  render(<Page />);
  await press("How it works");
  await press("Playground");
  await press("Off");
  const buttons = screen.getAllByText("0", { selector: "dialog button" });
  await click(buttons[buttons.length - 1]);
  await press("Reveal measurement");
  expect(document.querySelector("dialog")?.textContent).toContain(
    "Correct · Bob read 0",
  );
  await click(screen.getAllByText("X", { selector: "dialog button" })[0]);
  expect(
    (screen.getByText("Reveal measurement") as HTMLButtonElement).disabled,
  ).toBe(true);
  await press("Finish");
  expect(document.querySelector("dialog")).toBeNull();
});

it("compares lab results, repeats and clears them", async () => {
  render(<Page />);
  await press("Experiments");
  await press("Run experiment");
  expect(document.querySelector(".results tbody")?.textContent).toContain(
    "Candidate key",
  );
  await click(screen.getByText("Full eavesdropping"));
  await press("Run experiment");
  await press("Repeat experiment");
  expect(document.querySelectorAll(".results tbody tr")).toHaveLength(3);
  expect(document.querySelector(".results tbody")?.textContent).toContain(
    "Exchange aborted",
  );
  await press("Clear");
  expect(document.querySelector(".results")).toBeNull();
});
