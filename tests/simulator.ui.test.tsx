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
import { readInks } from "@/components/palette";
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
  vi.stubGlobal("scrollTo", vi.fn());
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
const caption = (view?: string) =>
  document.querySelector((view ? "." + view + " " : "") + ".caption")
    ?.textContent;
const list = () => press("See every photon");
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
  tick(2500);
  expect(flight()?.dataset.phase).toBe("eve");
  expect(flight()?.dataset.x).toBe("0.5");
  expect(flight()?.className).toContain("touched");
  expect(caption()).toContain("Eve guessed");
  await press("Pause");
  const frozen = flight()?.style.transform;
  tick(5000);
  expect(flight()?.style.transform).toBe(frozen);
  await press("Resume");
  tick(2500);
  expect(flight()?.dataset.phase).toBe("resend");
  tick(1600);
  expect(caption()).toContain("Bob used");
  tick(3200);
  expect(useSim.getState().sent).toBe(1);
  await press("Reset");
  expect(flight()).toBeNull();
  expect(useSim.getState().sent).toBe(0);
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
  expect(document.querySelector(".theatre.alone")).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe("");
  await press("Skip to result");
  expect(screen.getByRole("status").textContent).toContain("looks safe");
  expect(document.querySelector(".rate")?.textContent).toBe("0.0%");
  expect(document.querySelector(".theatre.open")).toBeTruthy();
  await click(field("Hide result"));
  expect(document.querySelector(".theatre.open")).toBeNull();
  await press("Show result");
  await list();
  expect(rows()).toBe(40);
  await press("Show all 1,000");
  expect(rows()).toBe(1000);
});

it("notes when Eve is switched on during a run", async () => {
  useSim.getState().configure({ seed: 42, eve: false });
  render(<Page />);
  await press("Send one");
  tick(10000);
  await click(field("Eve"));
  await press("Send one");
  tick(10000);
  await press("Skip to result");
  await list();
  await press("Show all 100");
  expect(document.querySelector(".photonList")?.textContent).toContain(
    "Eve enabled at photon 2",
  );
  expect(useSim.getState().run!.summary.intercepted).toBe(99);
});

it("plays, steps and resets from the keyboard", async () => {
  render(<Page />);
  key("ArrowRight");
  tick(10000);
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
  await click(field("Settings"));
  change("Photons to send", "20");
  change("Speed", "2×");
  await press("Done");
  expect(useSim.getState().speed).toBe(2);
  await press("Send photons");
  tick(5000);
  await press("Experiments");
  expect(useSim.getState().status).toBe("paused");
  await press("Simulator");
  await press("Skip to result");
  await list();
  await click(field("Photon 1"));
  expect(document.querySelector(".note")?.textContent).toContain(
    "Alice sent a",
  );
  await click(field("Close"));
  await click(field("Settings"));
  change("Channel noise", "5");
  expect(useSim.getState()).toMatchObject({ status: "idle", run: null });
});

it("teaches with real photons and checks a prediction", async () => {
  // Run animation frames at once, half a second apart.
  let now = 0;
  const queue: FrameRequestCallback[] = [];
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) =>
    queue.push(f),
  );
  const land = () =>
    act(() => {
      for (let i = 0; i < 12; i++)
        for (const f of queue.splice(0)) f((now += 500));
    });
  render(<Page />);
  await press("How it works");
  await click(screen.getByText("1", { selector: ".choice button" }));
  expect(caption("learn")).toContain("makes light at 135°");
  await press("Next");
  await click(screen.getByText("+", { selector: ".choice button" }));
  await press("Send a photon");
  land();
  expect(caption("learn")).toContain("always reads her 1");
  await click(screen.getByText("Your turn"));
  const send = () => screen.getByText("Send a photon") as HTMLButtonElement;
  expect(send().disabled).toBe(true);
  const zeros = screen.getAllByText("0", { selector: ".choice button" });
  await click(zeros[zeros.length - 1]);
  await click(send());
  land();
  expect(caption("learn")).toContain("Correct. Bob read 0");
  await click(screen.getAllByText("×", { selector: ".choice button" })[0]);
  expect(send().disabled).toBe(true);
  await press("Open the simulator");
  expect(document.querySelector(".learn")).toBeNull();
});

it("compares lab results, repeats and clears them", async () => {
  render(<Page />);
  await press("Experiments");
  await press("Run experiment");
  expect(document.querySelector(".results tbody")?.textContent).toContain(
    "Candidate key",
  );
  await click(screen.getByText("Eve reads everything"));
  await press("Run experiment");
  await press("Repeat experiment");
  expect(document.querySelectorAll(".results tbody tr")).toHaveLength(3);
  expect(document.querySelector(".results tbody")?.textContent).toContain(
    "Exchange aborted",
  );
  await press("Clear");
  expect(document.querySelector(".results")).toBeNull();
});

it("turns the dial and offers the opposite run next", async () => {
  useSim.getState().configure({ seed: 42 });
  render(<Page />);
  change("Eve reads", "40");
  expect(useSim.getState().settings.interception).toBe(40);
  await press("Skip to result");
  await press("Try it without Eve");
  expect(useSim.getState()).toMatchObject({ status: "running", sent: 0 });
  expect(useSim.getState().settings.eve).toBe(false);
});

it("never hands the canvas a missing color", () => {
  const root = document.documentElement.style;
  expect(readInks(document.body)).toBeNull();
  const names = ["surface", "alice", "bob", "signal", "text"];
  for (const n of names) root.setProperty("--" + n, "#101010");
  expect(readInks(document.documentElement)).toBeNull();
  for (const a of [0, 45, 90, 135]) root.setProperty("--angle-" + a, "#202020");
  expect(readInks(document.documentElement)?.eve).toBe("#101010");
  document.documentElement.removeAttribute("style");
});
