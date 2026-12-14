import { useEffect, useState, type ReactNode } from "react";
import { useSim } from "@/state/playback";
import { frameAt, isSlow } from "@/state/timeline";
import { EveSwitch, Transport } from "./Controls";
import { EDGE, Scene, type Name } from "./Scene";
import { fmt } from "./common";
import { caption } from "./story";

const about = {
  Alice:
    "Alice picks a random bit and a random filter for each photon. The two together set the angle of the light.",
  Eve: "Eve wants the key. She has to guess a filter to read each photon, and a wrong guess changes it.",
  Bob: "Bob does not know which filter Alice used, so he guesses. Half of his guesses are right.",
};

function Station({
  name,
  role,
  hint,
  children,
}: {
  name: Name;
  role: string;
  hint: (name: Name | null) => void;
  children?: ReactNode;
}) {
  const basis = useSim((s) => {
    const p = s.run?.photons[Math.min(s.sent, s.settings.count - 1)];
    if (!p || s.status === "done") return null;
    return name === "Eve" ? (p.eve?.basis ?? null) : p[lower(name)].basis;
  });
  return (
    <div className={"station " + name}>
      <button
        className="person"
        onPointerEnter={() => hint(name)}
        onPointerLeave={() => hint(null)}
        onFocus={() => hint(name)}
        onBlur={() => hint(null)}
        aria-label={name + ". " + about[name]}
      >
        <svg
          className={basis ? "filter" : "filter scanning"}
          style={basis === "X" ? { transform: "rotate(45deg)" } : undefined}
          viewBox="0 0 32 32"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M3 16h26M16 3v26" />
        </svg>
      </button>
      <div className="label">
        <b>{name}</b>
        <span>{role}</span>
        {children}
      </div>
    </div>
  );
}
const lower = (name: "Alice" | "Bob") => (name === "Alice" ? "alice" : "bob");

function Flight() {
  const photon = useSim((s) => {
    const p = s.run?.photons[s.sent];
    const waiting = s.status === "paused" && !s.elapsed;
    return p && !waiting && isSlow(s.sent, s.stepping) ? p : null;
  });
  const elapsed = useSim((s) => (photon ? s.elapsed : 0));
  const reduced = useReducedMotion();
  if (!photon) return null;
  const now = frameAt(photon, elapsed);
  let { x, angle } = now;
  if (reduced) {
    // Jump between stations and show only finished angles.
    x = now.phase === "out" ? 0 : now.phase === "eve" ? 0.5 : x < 1 ? 0.5 : 1;
    angle = {
      out: photon.alice,
      eve: photon.eve,
      resend: photon.eve,
      bob: photon.bob,
      read: photon.bob,
    }[now.phase]!.angle;
  }
  const at = 100 * (EDGE + x * (1 - 2 * EDGE));
  const owner =
    x === 1 ? "bob" : photon.eve && now.phase !== "out" ? "signal" : "";
  return (
    <div
      className={
        "flight " +
        owner +
        (now.phase === "read" && !photon.match ? " dropped" : "")
      }
      data-phase={now.phase}
      style={{ transform: `translate(calc(${at}cqw - 50%), -50%)` }}
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        style={{ transform: `rotate(${-angle}deg)` }}
        aria-hidden="true"
      >
        <path d="M3 16h26" />
      </svg>
    </div>
  );
}
function useReducedMotion() {
  const [reduced, set] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => set(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}
function Clock() {
  const running = useSim((s) => s.status === "running");
  useEffect(() => {
    if (!running) return;
    let frame = 0,
      last = performance.now();
    function update(now: number) {
      useSim.getState().tick(Math.max(0, Math.min(150, now - last)));
      last = now;
      frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [running]);
  return null;
}
function Count() {
  const sent = useSim((s) => s.sent),
    count = useSim((s) => s.settings.count);
  return (
    <span className="mono muted">
      {fmt(sent)} / {fmt(count)} photons sent
    </span>
  );
}
export function Channel() {
  const eve = useSim((s) => s.settings.eve);
  const line = useSim((s) =>
    caption(s.run, s.sent, s.elapsed, s.stepping, s.status === "paused"),
  );
  const abort = useSim(
    (s) =>
      s.status === "done" && s.run?.summary.decision === "Exchange aborted",
  );
  const [hint, setHint] = useState<Name | null>(null);
  return (
    <section aria-label="Simulation">
      <Clock />
      <div className={"scene" + (eve ? "" : " alone")}>
        <Scene active={hint} />
        <Station name="Alice" role="Sends the light" hint={setHint} />
        <Station
          name="Eve"
          role={eve ? "Is listening in" : "Is away"}
          hint={setHint}
        >
          <EveSwitch />
        </Station>
        <Station name="Bob" role="Reads the light" hint={setHint} />
        <Flight />
      </div>
      <div className="wrap below">
        <p className={"caption" + (abort && !hint ? " alarm" : "")}>
          {hint ? about[hint] : line}
        </p>
        <Transport />
        <Count />
      </div>
    </section>
  );
}
