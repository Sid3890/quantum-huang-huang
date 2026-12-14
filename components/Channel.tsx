import { useEffect, useState, useRef } from "react";
import { Maximize2, Minimize2, Check, Radio } from "lucide-react";
import { motion } from "framer-motion";
import { duration, stages, demoSteps, useSim } from "@/state/playback";
import { Wheel, fmt, pct, verdict } from "./common";
import { Transport } from "./Controls";

function Station({ name, role }: { name: string; role: string }) {
  return (
    <div className={"participant " + name}>
      <h3>{name}</h3>
      <span>{role}</span>
    </div>
  );
}
const ticks = Array.from({ length: 41 }, (_, i) => `M${i * 25} 5v6`).join("");
function ChannelLine() {
  return (
    <svg
      className="line"
      viewBox="0 0 1000 16"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={"M0 8h1000" + ticks} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
function Flight() {
  const t = useSim((s) =>
    s.stage === 4 && !s.fast ? (s.elapsed * s.settings.count) / duration(s) : 0,
  );
  const r = useSim((s) =>
      s.stage === 4 && !s.fast ? s.run?.photons[s.sent] : null,
    ),
    view = useSim((s) => s.view);
  if (!r) return null;
  const u = t % 1,
    intercept = r.eve && (view === "Observer" || view === "Eve");
  const x = intercept
    ? u < 0.36
      ? u / 0.72
      : u < 0.64
        ? 0.5
        : 0.5 + (u - 0.64) / 0.72
    : u;
  const measuring = intercept && x === 0.5;
  const state =
    view === "Observer" ||
    (view === "Alice" && u < 0.35) ||
    (view === "Eve" && intercept && u >= 0.5)
      ? u >= 0.5 && r.eve
        ? r.eve
        : r.alice
      : null;
  return (
    <>
      <div
        className={"flight " + (measuring ? "measuring" : "")}
        style={{
          left: 14 + 72 * x + "%",
          color: intercept && u >= 0.5 ? "var(--signal)" : "var(--text)",
          transform: "translate(-50%, -50%)",
        }}
      >
        {state ? <Wheel state={state} size={32} /> : <Radio size={16} />}
      </div>
      {(view === "Bob" || view === "Observer") && (
        <div
          className="analyzer"
          style={{
            transform: "rotate(" + (r.bob.basis === "X" ? -45 : 0) + "deg)",
          }}
        >
          <svg
            width="32"
            height="32"
            viewBox="0 0 32 32"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d="M3 16h26M16 3v26" />
          </svg>
        </div>
      )}
    </>
  );
}
function Clock() {
  const running = useSim((s) => s.status === "Running");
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
const fade = { duration: 0.15, ease: "easeOut" } as const;
const symbol = { Z: "+", X: "×" };
const descriptions = [
  "Press Send photons to start. Try it with Eve on, then with Eve off.",
  "Alice picks a random 0 or 1 for each photon.",
  "For each photon she picks a random filter: upright (+) or diagonal (×).",
  "The bit and the filter set the angle of each photon.",
  "Bob guesses a filter for each photon. A wrong guess gives a random answer.",
  "They compare filters in public and keep only the photons where both match.",
  "They compare a few kept bits. Errors mean something disturbed the light.",
  "The compared bits are thrown away. The rest can become the key.",
];
export function Channel() {
  const sent = useSim((s) => s.sent),
    stage = useSim((s) => s.stage),
    status = useSim((s) => s.status),
    run = useSim((s) => s.run),
    settings = useSim((s) => s.settings),
    view = useSim((s) => s.view),
    demo = useSim((s) => !!s.demo),
    scene = useSim((s) => s.scene);
  const [expanded, expand] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const eve = settings.eve && (view === "Observer" || view === "Eve");
  const busy = status === "Preparing",
    classical = stage === 5 || stage === 6;
  const last = run?.photons[sent - 1];
  useEffect(() => {
    if (!expanded) return;
    const exit = (e: KeyboardEvent) => {
      if (e.key === "Escape") expand(false);
    };
    window.addEventListener("keydown", exit);
    return () => window.removeEventListener("keydown", exit);
  }, [expanded]);
  return (
    <section
      className={"panel channel " + (expanded ? "expanded" : "")}
      data-status={status}
      ref={ref}
    >
      <Clock />
      <div className="scene">
        <div className="sceneHead">
          <h2>Light channel</h2>
          <span className="mono muted">{status}</span>
          <span className="mono muted ml-auto">
            <span className="text-text">{fmt(sent)}</span> /{" "}
            {fmt(settings.count)} <span className="phLabel">photons</span>
          </span>
          <button
            className="plain"
            title={expanded ? "Exit focus" : "Expand channel"}
            aria-label={expanded ? "Exit focus" : "Expand channel"}
            onClick={() => expand(!expanded)}
          >
            {expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        </div>
        <div className="space">
          <ChannelLine />
          <Station name="Alice" role="Sends the light" />
          {eve && <Station name="Eve" role="Listens in" />}
          <Station name="Bob" role="Measures the light" />
          <Flight />
        </div>
        <div className={"classical " + (classical ? "communicating" : "")}>
          <span />
          <div>Public conversation between Alice and Bob</div>
          <span />
        </div>
      </div>
      <div className="deck">
        <div className="caption" aria-live="polite">
          {(demo || stage > 0) && (
            <span>
              {demo
                ? "Demo " + (scene + 1) + "/" + demoSteps.length
                : "Step " + stage + " of 7"}
            </span>
          )}
          {status === "Failed"
            ? "Something went wrong. Press Retry."
            : demo
              ? demoSteps[scene][3]
              : descriptions[stage]}
          {stage === 4 && last && view === "Observer" && (
            <div className="journey">
              <span>#{sent}</span>Alice <Wheel state={last.alice} />
              {last.eve && (
                <>
                  → Eve <Wheel state={last.eve} />
                  {last.eve.basis !== last.alice.basis ? (
                    <b className="signal">Wrong filter, light changed</b>
                  ) : (
                    "Right filter, no change"
                  )}
                </>
              )}
              <span>
                → Bob read {last.readout} with {symbol[last.bob.basis]}
              </span>
              {last.error && (
                <b className="signal">
                  Alice sent {last.alice.bit}.{" "}
                  {last.bob.bit !== last.readout
                    ? "Noise flipped it."
                    : "Eve caused this error."}
                </b>
              )}
            </div>
          )}
          {run && stage >= 6 && (
            <div className="mt-1">
              Errors found in the check: {pct(run.summary.estimate)}
              {view === "Observer" &&
                ". Across all kept bits: " + pct(run.summary.actual)}
              {stage === 7 && ". " + verdict(run.summary)}
            </div>
          )}
        </div>
        <Cells />
        <Reconciliation />
        <div className="steps">
          {stages.slice(1).map((label, i) => (
            <button
              key={label}
              aria-label={label}
              disabled={busy || demo}
              onClick={() => useSim.getState().jump(i + 1)}
              className={
                stage === i + 1 || (!stage && !i)
                  ? "active"
                  : stage > i + 1
                    ? "done"
                    : ""
              }
            >
              <span>{stage > i + 1 ? <Check size={12} /> : i + 1}</span>
              <span>{label}</span>
            </button>
          ))}
        </div>
        <Transport />
      </div>
    </section>
  );
}
function Reconciliation() {
  const stage = useSim((s) => s.stage),
    run = useSim((s) => s.run);
  if (!run || stage < 5 || stage > 6) return null;
  return (
    <div className="reconcile">
      <span className="mono">
        {stage === 5 ? "Filters (Alice Bob)" : "Compared bits"}
      </span>
      {run.photons.slice(0, 16).map((p) => (
        <motion.span
          key={p.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={fade}
          className={
            !p.match ? "muted" : stage === 6 && p.sampled ? "sampled" : ""
          }
          title={"Photon " + p.id}
        >
          {stage === 6 && p.sampled
            ? p.alice.bit + "/" + p.readout
            : symbol[p.alice.basis] + symbol[p.bob.basis]}
        </motion.span>
      ))}
      {run.photons.length > 16 && <small>First 16</small>}
    </div>
  );
}
export function Cells() {
  const stage = useSim((s) => s.stage),
    run = useSim((s) => s.run),
    view = useSim((s) => s.view);
  if (!run || !stage || stage > 3 || !(view === "Alice" || view === "Observer"))
    return null;
  return (
    <div className="cells">
      {run.photons.slice(0, 32).map((r) => (
        <motion.div
          key={r.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={fade}
        >
          <b>{r.alice.bit}</b>
          {stage >= 2 && <span>{symbol[r.alice.basis]}</span>}
          {stage >= 3 && <Wheel state={r.alice} />}
        </motion.div>
      ))}
      {run.photons.length > 32 && <span>+{fmt(run.photons.length - 32)}</span>}
    </div>
  );
}
