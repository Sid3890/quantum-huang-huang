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
import { Words } from "@/components/Words";
import { readInks } from "@/components/palette";
import { useSim } from "@/state/playback";

vi.mock("@/state/compute", () => ({
  compute: async (settings: Settings | Settings[]) =>
    Array.isArray(settings)
      ? settings.map((c) => simulate({ ...c, seed: 42 }).summary)
      : simulate({ ...settings, seed: 42 }),
}));

beforeEach(() => {
  sessionStorage.setItem("qubit-intro", "1");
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
/** Goes to another screen. The old one takes a moment to clear. */
const turn = () => act(() => new Promise((r) => setTimeout(r, 200)));
const go = async (label: string) => {
  await press(label);
  await turn();
};
const tick = (ms: number) => act(() => useSim.getState().tick(ms));
const change = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });
/** Drawers take a moment to slide away. */
const shut = async () => {
  await click(field("Close"));
  await act(() => new Promise((r) => setTimeout(r, 250)));
  expect(document.querySelector("dialog")).toBeNull();
};
const flight = () => document.querySelector<HTMLElement>(".flight");
const note = (name: string) => {
  const lines = document.querySelectorAll(`.${name} .note p`);
  return lines.length
    ? [...lines].map((l) => l.textContent).join(". ")
    : undefined;
};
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
  expect(note("Alice")).toContain("Sends a " + photons[0].alice.bit);
  expect(note("Eve")).toBeUndefined();
  tick(5000);
  expect(flight()?.dataset.phase).toBe("eve");
  expect(flight()?.dataset.x).toBe("0.5");
  expect(flight()?.className).toContain("touched");
  expect(note("Eve")).toMatch(/^Guesses the . filter$/);
  tick(2000);
  expect(note("Eve")).toMatch(/Lucky|Wrong/);
  await press("Pause");
  const frozen = flight()?.style.transform;
  tick(5000);
  expect(flight()?.style.transform).toBe(frozen);
  await press("Resume");
  tick(3500);
  expect(flight()?.dataset.phase).toBe("resend");
  tick(3500);
  expect(note("Bob")).toMatch(/^Uses the . filter$/);
  expect(document.querySelector(".joined")).toBeNull();
  tick(2500);
  expect(note("Bob")).toContain("Reads a " + photons[0].readout);
  expect(document.querySelector(".joined")).toBeTruthy();
  // Everything said along the way is still there to compare.
  expect(note("Alice")).toContain("Sends a");
  expect(note("Eve")).toContain("Guesses");
  tick(4000);
  expect(useSim.getState().sent).toBe(1);
  expect(note("Bob")).toBeUndefined();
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
  expect(document.querySelector(".scene.alone")).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe("");
  await press("Skip to result");
  expect(screen.getByRole("status").textContent).toContain("looks safe");
  expect(document.querySelector(".rate")?.textContent).toBe("0.0%");
  expect(document.querySelector("section.open")).toBeTruthy();
  await click(field("Hide result"));
  expect(document.querySelector("section.open")).toBeNull();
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
  await press("Show all 500");
  expect(document.querySelector(".photonList")?.textContent).toContain(
    "Eve enabled at photon 2",
  );
  expect(useSim.getState().run!.summary.intercepted).toBe(499);
});

it("plays, steps and resets", async () => {
  render(<Page />);
  await press("Send one");
  tick(21000);
  expect(useSim.getState()).toMatchObject({ status: "paused", sent: 1 });
  await press("Resume");
  expect(useSim.getState().status).toBe("running");
  await press("Reset");
  expect(useSim.getState().status).toBe("idle");
});

it("opens a photon's story and pauses when leaving the simulator", async () => {
  useSim.getState().configure({ seed: 42 });
  render(<Page />);
  await click(field("Settings"));
  await press("20");
  await press("2×");
  await shut();
  expect(useSim.getState().speed).toBe(2);
  await press("Send photons");
  tick(5000);
  await go("Experiments");
  expect(useSim.getState().status).toBe("paused");
  await go("Simulator");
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
  await go("How it works");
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
  await go("Open the simulator");
  expect(document.querySelector(".learn")).toBeNull();
});

it("compares lab results, keeps them, and clears them", async () => {
  render(<Page />);
  await go("Experiments");
  await press("Run experiment");
  const result = () => document.querySelector(".result")?.textContent;
  expect(result()).toContain("No errors, so the key is safe");
  await press("Next question");
  expect(result()).toBe("");
  await press("Run experiment");
  await press("Repeat experiment");
  expect(result()).toContain("Eve is caught");
  // Leaving the screen does not lose the results.
  await go("Simulator");
  await go("Experiments");
  expect(result()).toContain("Eve is caught");
  await press("See every run");
  expect(document.querySelectorAll(".results tbody tr")).toHaveLength(3);
  expect(document.querySelector(".results tbody")?.textContent).toContain(
    "Candidate key",
  );
  await press("Clear");
  expect(document.querySelector(".results")).toBeNull();
  expect(result()).toBe("");
});

it("keeps one scene up while the screens change", async () => {
  render(<Page />);
  const canvas = document.querySelector(".scene canvas");
  expect(canvas).toBeTruthy();
  for (const screen of ["How it works", "Experiments", "Simulator"]) {
    await go(screen);
    expect(document.querySelector(".scene canvas")).toBe(canvas);
    expect(document.querySelectorAll("h1")).toHaveLength(1);
  }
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

it("opens with the problem, once per visit, and can be skipped", async () => {
  sessionStorage.clear();
  const { unmount } = render(<Page />);
  expect(document.querySelector("h1")?.textContent).toContain("nobody notices");
  expect(document.querySelector(".console")).toBeNull();
  key("r");
  key(" ");
  await turn();
  expect(document.querySelector(".opening")).toBeNull();
  // The key that starts the simulator does not also start a run.
  expect(useSim.getState().status).toBe("idle");
  expect(document.querySelector(".console")).toBeTruthy();
  unmount();
  render(<Page />);
  expect(document.querySelector(".opening")).toBeNull();
  await click(screen.getByTitle("Play the opening again"));
  await turn();
  await go("Start the simulation");
  expect(document.querySelector(".opening")).toBeNull();
});

it("closes the settings drawer with Escape and brings the result back", async () => {
  render(<Page />);
  await press("Skip to result");
  field("Settings").focus();
  await click(field("Settings"));
  expect(document.querySelector("section.open")).toBeNull();
  expect(document.querySelector(".theatre.aside")).toBeTruthy();
  act(
    () =>
      void fireEvent(
        document.querySelector("dialog")!,
        new Event("cancel", { cancelable: true }),
      ),
  );
  await act(() => new Promise((r) => setTimeout(r, 250)));
  expect(document.querySelector("dialog")).toBeNull();
  expect(document.activeElement).toBe(field("Settings"));
  expect(document.querySelector("section.open")).toBeTruthy();
});

it("marks words without changing what a sentence says", () => {
  const says =
    "Eve guessed the × filter. Alice used +. It is now 45°, not 90°.";
  const { container } = render(<Words>{says}</Words>);
  expect(container.textContent).toBe(says);
  expect(container.querySelectorAll("svg")).toHaveLength(4);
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

it("answers the side by side experiments in plain words", async () => {
  render(<Page />);
  await go("Experiments");
  await click(screen.getByText("Eve and noise together"));
  await press("Run experiment");
  const table = document.querySelector(".mix")!;
  expect(table.querySelectorAll("td")).toHaveLength(15);

  expect(table.querySelector("td")?.textContent).toBe("0All clear");
  expect(table.querySelector("tr:last-child td")?.textContent).toContain(
    "Eve caught",
  );
  await press("Next question");
  await press("Run experiment");
  expect(document.querySelectorAll(".aim tbody tr")).toHaveLength(6);
});
