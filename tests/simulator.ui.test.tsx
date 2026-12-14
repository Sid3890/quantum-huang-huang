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
import { useSim } from "@/state/playback";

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
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  HTMLCanvasElement.prototype.getContext = () => null;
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
const rows = () =>
  document.querySelectorAll(".photonList tbody tr:not(.note)").length;
const key = (k: string) =>
  act(() => void fireEvent.keyDown(document.body, { key: k }));

it("follows a photon through Eve to Bob and explains each stage", async () => {
  useSim.getState().configure({ seed: 42 });
  render(<Page />);
  expect(flight()).toBeNull();
  await press("Send photons");
  const { photons } = useSim.getState().run!;
  tick(100);
  expect(caption()).toContain("Alice sends a " + photons[0].alice.bit);
  tick(500);
  expect(flight()?.dataset.phase).toBe("eve");
  expect(flight()?.style.transform).toContain("50cqw");
  expect(caption()).toContain("Eve guessed");
  await press("Pause");
  const frozen = flight()?.style.transform;
  tick(5000);
  expect(flight()?.style.transform).toBe(frozen);
  await press("Resume");
  tick(700);
  expect(flight()?.dataset.phase).toBe("resend");
  tick(900);
  expect(caption()).toContain("Bob used");
  tick(1200);
  expect(rows()).toBe(1);
  await press("Reset");
  expect(flight()).toBeNull();
  expect(rows()).toBe(0);
});

it("catches Eve, and accepts the key without her", async () => {
  useSim.getState().configure({ seed: 42, count: 1000 });
  render(<Page />);
  await press("Skip to result");
  expect(screen.getByRole("status").textContent).toContain(
    "Someone may be listening",
  );
  await click(field("Eve"));
  expect(screen.getByText("EVE OFF")).toBeTruthy();
  expect(document.querySelector(".scene.alone")).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe("");
  await press("Skip to result");
  expect(screen.getByRole("status").textContent).toContain("looks safe");
  expect(document.querySelector(".rate")?.textContent).toBe("0.0%");
  expect(rows()).toBe(40);
  await press("Show all 1,000");
  expect(rows()).toBe(1000);
});

it("notes when Eve is switched on during a run", async () => {
  useSim.getState().configure({ seed: 42, eve: false });
  render(<Page />);
  await press("Send one");
  tick(5000);
  await click(field("Eve"));
  await press("Send one");
  tick(5000);
  expect(document.querySelector(".photonList")?.textContent).toContain(
    "Eve enabled at photon 2",
  );
  expect(useSim.getState().run!.summary.intercepted).toBe(99);
});

it("plays, steps and resets from the keyboard", async () => {
  render(<Page />);
  key("ArrowRight");
  tick(5000);
  expect(useSim.getState()).toMatchObject({ status: "paused", sent: 1 });
  key(" ");
  expect(useSim.getState().status).toBe("running");
  key("r");
  expect(useSim.getState().status).toBe("idle");
  await press("How it works");
  key(" ");
  expect(useSim.getState().status).toBe("idle");
});

it("opens a photon's story and pauses when leaving the simulator", async () => {
  useSim.getState().configure({ seed: 42 });
  render(<Page />);
  await press("Settings");
  change("Photons to send", "20");
  change("Speed", "2×");
  await press("Done");
  expect(useSim.getState().speed).toBe(2);
  await press("Send photons");
  tick(4000);
  await press("Experiments");
  expect(useSim.getState().status).toBe("paused");
  await press("Simulator");
  await click(field("Photon 1"));
  expect(document.querySelector(".note")?.textContent).toContain(
    "Alice sent a",
  );
  await press("Settings");
  change("Channel noise", "5");
  expect(useSim.getState()).toMatchObject({ status: "idle", run: null });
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
