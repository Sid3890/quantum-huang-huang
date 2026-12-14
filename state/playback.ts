import { create } from "zustand";
import type { Viewer } from "../engine/visibility";
import { defaults, type Run, type Settings } from "../engine/simulate";
import { compute } from "./compute";
export type View = Viewer;
export type Status =
  "Ready" | "Preparing" | "Running" | "Paused" | "Complete" | "Failed";
export const stages = [
  "Ready",
  "Pick bits",
  "Pick filters",
  "Prepare light",
  "Send",
  "Keep matches",
  "Check errors",
  "Make the key",
];
export const demoSteps = [
  [
    0,
    0,
    4200,
    "Alice wants to share a secret key with Bob. First, nobody is listening.",
  ],
  [0, 1, 2600, "Alice picks 16 random bits. Each is a 0 or a 1."],
  [
    0,
    2,
    2400,
    "For each bit she picks a random filter: upright (+) or diagonal (×).",
  ],
  [0, 3, 2600, "The bit and the filter set the angle of each photon."],
  [
    0,
    4,
    13600,
    "Bob does not know her filters, so he guesses one for each photon.",
  ],
  [
    0,
    5,
    3500,
    "They compare filters in public and keep only the photons where both match.",
  ],
  [
    0,
    6,
    4000,
    "They compare a few of the kept bits. They all agree, so nothing disturbed the light.",
  ],
  [
    0,
    7,
    2900,
    "The bits they compared are thrown away. The rest become the secret key.",
  ],
  [
    1,
    3,
    3600,
    "Now Eve listens in. She measures every photon and sends Bob a replacement.",
  ],
  [
    1,
    4,
    19200,
    "When Eve guesses the wrong filter, the angle changes and Bob may read the wrong bit.",
  ],
  [
    1,
    5,
    3300,
    "Again they keep only the photons where Alice’s and Bob’s filters match.",
  ],
  [
    1,
    6,
    3300,
    "They compare a few bits. With so few photons, they could still miss Eve.",
  ],
  [
    2,
    6,
    5200,
    "So try 10,000 photons. Eve’s wrong guesses spoil about 1 in 4 kept bits.",
  ],
  [
    2,
    7,
    4600,
    "That is far above the 11% limit, so they throw the key away before using it.",
  ],
] as const;
interface Playback {
  settings: Settings;
  view: View;
  status: Status;
  run: Run | null;
  stage: number;
  elapsed: number;
  sent: number;
  speed: number;
  fast: boolean;
  demo: Run[] | null;
  scene: number;
  prior: Pick<Playback, "settings" | "view" | "fast" | "speed"> | null;
  revision: number;
}
interface Actions {
  configure: (changes: Partial<Settings>) => void;
  reset: () => void;
  start: (target?: number, asDemo?: boolean) => Promise<void>;
  jump: (stage: number) => void;
  toggle: () => void;
  replay: () => void;
  skip: () => void;
  tick: (ms: number) => void;
}
const initial = {
  prior: null,
  status: "Ready" as Status,
  run: null,
  stage: 0,
  sent: 0,
  elapsed: 0,
  demo: null,
  scene: 0,
};
function position(run: Run, stage: number) {
  return { run, stage, sent: stage > 4 ? run.photons.length : 0, elapsed: 0 };
}
function scenePosition(demo: Run[], scene: number) {
  const [run, stage] = demoSteps[scene];
  return { ...position(demo[run], stage), scene, settings: demo[run].settings };
}
export const duration = (s: Playback) =>
  s.demo
    ? demoSteps[s.scene][2]
    : s.fast
      ? 120
      : s.stage === 4
        ? s.settings.count * 1500
        : 2400;
export const useSim = create<Playback & Actions>((set, get) => ({
  ...initial,
  settings: defaults,
  speed: 1,
  view: "Observer",
  fast: false,
  revision: 0,
  reset: () =>
    set((s) => ({ ...initial, ...s.prior, revision: s.revision + 1 })),
  configure: (changes) =>
    set((s) => ({
      ...initial,
      settings: { ...s.settings, ...changes },
      revision: s.revision + 1,
    })),
  start: async (target, asDemo = false) => {
    const { settings, view, speed, fast } = get();
    const prior = get().prior ?? { settings, view, speed, fast };
    const revision = get().revision + 1;
    set({
      ...initial,
      status: "Preparing",
      revision,
      ...(asDemo ? { prior, view: "Observer", speed: 1, fast: false } : {}),
    });
    try {
      if (asDemo) {
        const demo = await Promise.all(
          [
            { ...defaults, eve: false },
            defaults,
            { ...defaults, count: 10000 },
          ].map((c) => compute(c)),
        );
        if (get().revision === revision)
          set({ ...scenePosition(demo, 0), demo, status: "Running" });
      } else {
        const run = await compute(get().settings);
        if (get().revision === revision)
          set({
            ...position(run, target ?? 1),
            status: target === undefined ? "Running" : "Paused",
          });
      }
    } catch {
      if (get().revision === revision) set({ status: "Failed" });
    }
  },
  jump: (stage) => {
    const { run, start, reset } = get();
    if (stage < 1) return reset();
    if (!run) {
      void start(stage);
      return;
    }
    set({ ...position(run, Math.min(stage, 7)), status: "Paused" });
  },
  toggle: () => {
    const { status, start, replay } = get();
    if (status === "Complete") replay();
    else if (status === "Ready" || status === "Failed") void start();
    else if (status !== "Preparing")
      set({ status: status === "Running" ? "Paused" : "Running" });
  },
  replay: () => {
    const { demo, run } = get();
    if (run)
      set({
        ...(demo ? scenePosition(demo, 0) : position(run, 1)),
        status: "Running",
      });
  },
  skip: () => {
    const { demo, scene } = get();
    if (!demo) return;
    if (scene + 1 < demoSteps.length) set(scenePosition(demo, scene + 1));
    else set({ status: "Complete" });
  },
  tick: (ms) => {
    const s = get();
    if (!s.run || s.status !== "Running") return;
    const elapsed = s.elapsed + ms * s.speed;
    const total = duration(s);
    if (elapsed >= total) {
      if (s.demo) s.skip();
      else if (s.stage === 7) set({ status: "Complete" });
      else set(position(s.run, s.stage + 1));
      if (elapsed > total && get().status === "Running")
        get().tick((elapsed - total) / s.speed);
    } else
      set({
        elapsed,
        sent:
          s.stage === 4
            ? Math.floor((elapsed * s.settings.count) / total)
            : s.sent,
      });
  },
}));
