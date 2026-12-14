import { create } from "zustand";
import {
  defaults,
  simulate,
  type Run,
  type Settings,
} from "../engine/simulate";
import { duration } from "./timeline";

export type Status = "idle" | "running" | "paused" | "done";
interface Playback {
  settings: Settings;
  status: Status;
  run: Run | null;
  /** Photons that have finished their trip. */
  sent: number;
  /** Time spent on the current photon, in ms at normal speed. */
  elapsed: number;
  speed: number;
  /** The current photon was sent with Step and stops when it lands. */
  stepping: boolean;
}
interface Actions {
  configure: (changes: Partial<Settings>) => void;
  setEve: (eve: boolean) => void;
  setSpeed: (speed: number) => void;
  toggle: () => void;
  step: () => void;
  finish: () => void;
  reset: () => void;
  tick: (ms: number) => void;
}
const idle = {
  status: "idle" as Status,
  run: null,
  sent: 0,
  elapsed: 0,
  stepping: false,
};
/** Every run gets a seed, so a mid-run change can rebuild it identically. */
const begin = (settings: Settings) =>
  simulate({
    ...settings,
    seed: settings.seed ?? Math.floor(Math.random() * 4294967296),
  });

export const useSim = create<Playback & Actions>((set, get) => ({
  ...idle,
  settings: defaults,
  speed: 1,
  configure: (changes) =>
    set((s) => ({ ...idle, settings: { ...s.settings, ...changes } })),
  setSpeed: (speed) => set({ speed }),
  setEve: (eve) => {
    const { run, status, sent, elapsed, settings } = get();
    if (eve === settings.eve) return;
    if (!run || status === "done") return get().configure({ eve });
    // The photon already in flight keeps its outcome.
    const at = sent + (elapsed > 0 ? 1 : 0);
    const changes = (run.settings.changes ?? []).filter((c) => c.at < at);
    set({
      settings: { ...settings, eve },
      run:
        at < run.photons.length
          ? simulate({ ...run.settings, changes: [...changes, { at, eve }] })
          : run,
    });
  },
  toggle: () => {
    const { status, settings } = get();
    if (status === "idle" || status === "done")
      set({ ...idle, run: begin(settings), status: "running" });
    else
      set({
        status: status === "running" ? "paused" : "running",
        stepping: false,
      });
  },
  step: () => {
    const { status, settings } = get();
    if (status === "idle")
      set({
        ...idle,
        run: begin(settings),
        status: "running",
        stepping: true,
      });
    else if (status === "paused") set({ status: "running", stepping: true });
  },
  finish: () => {
    const { run, settings } = get();
    const full = run ?? begin(settings);
    set({ ...idle, run: full, sent: full.photons.length, status: "done" });
  },
  reset: () => set(idle),
  tick: (ms) => {
    const s = get();
    if (!s.run || s.status !== "running") return;
    const { photons } = s.run;
    let { sent, elapsed } = s;
    elapsed += ms * s.speed;
    while (sent < photons.length) {
      const total = duration(photons[sent], photons.length, s.stepping);
      if (elapsed < total) break;
      elapsed -= total;
      sent++;
      if (s.stepping) {
        set({
          sent,
          elapsed: 0,
          stepping: false,
          status: sent === photons.length ? "done" : "paused",
        });
        return;
      }
    }
    if (sent === photons.length) set({ sent, elapsed: 0, status: "done" });
    else set({ sent, elapsed });
  },
}));
