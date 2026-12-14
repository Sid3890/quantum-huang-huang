import { memo, useEffect, useState, useRef } from "react";
import { Euler, Vector3 } from "three";
import {
  Activity,
  LockKeyhole,
  Maximize2,
  Minimize2,
  UserRound,
  VenetianMask,
  Check,
  Radio,
} from "lucide-react";
import { motion } from "framer-motion";
import { duration, stages, demoSteps, useSim } from "@/state/playback";
import { Wheel, fmt } from "./common";
import { Transport } from "./Controls";
import { randomSource } from "@/engine/random";

const rng = randomSource(104);
const dust = Array.from({ length: 190 }, () => [
  rng() * 1000,
  rng() * 330,
  rng() * 1.1 + 0.2,
  0.12 + rng() * 0.6,
]);
function ring(y: number, angle: number, tilt: number) {
  const r = Math.sqrt(1 - y * y);
  const rotation = new Euler(tilt, angle, -0.38);
  return Array.from({ length: 81 }, (_, i) => {
    const a = (Math.PI * i) / 40;
    const v = new Vector3(Math.cos(a) * r, y, Math.sin(a) * r).applyEuler(
      rotation,
    );
    return (
      (i ? "L" : "M") +
      (90 + v.x * 58).toFixed(2) +
      " " +
      (90 + v.y * 58).toFixed(2)
    );
  }).join("");
}
const mesh = Array.from({ length: 17 }, (_, i) => [
  ring((i - 8) / 9, 0, 0.32),
  ring(0, i * 0.185, 1.57),
]).flat();
const Orb = memo(function Orb({
  name,
  role,
  color,
}: {
  name: string;
  role: string;
  color: string;
}) {
  const Icon = name === "Eve" ? VenetianMask : UserRound;
  return (
    <div className={"participant " + name} style={{ color }}>
      <div className="orb">
        <svg viewBox="0 0 180 180" aria-hidden="true">
          <defs>
            <radialGradient id={name}>
              <stop stopColor="#10121e" />
              <stop offset=".52" stopColor="currentColor" stopOpacity=".11" />
              <stop offset=".8" stopColor="currentColor" stopOpacity=".23" />
              <stop offset=".98" stopColor="currentColor" stopOpacity=".52" />
              <stop offset="1" stopColor="currentColor" stopOpacity=".85" />
            </radialGradient>
            <linearGradient id={name + "orbit"} x2="1" y2=".6">
              <stop stopColor="currentColor" />
              <stop offset=".55" stopColor="currentColor" stopOpacity=".08" />
              <stop offset="1" stopColor="currentColor" />
            </linearGradient>
          </defs>
          <circle
            cx="90"
            cy="90"
            r="69"
            fill="none"
            stroke="currentColor"
            opacity=".38"
            strokeDasharray="1 5"
          />
          <circle cx="90" cy="90" r="58" stroke="currentColor" fill="#0b0d1a" />
          <circle cx="90" cy="90" r="58" fill={"url(#" + name + ")"} />
          <g fill="none" stroke="currentColor" strokeWidth=".52" opacity=".34">
            {mesh.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
          <g className="orbits">
            <ellipse
              cx="90"
              cy="90"
              rx="84"
              ry="34"
              transform="rotate(-34 90 90)"
              fill="none"
              stroke={"url(#" + name + "orbit)"}
            />
            <ellipse
              cx="90"
              cy="90"
              rx="79"
              ry="42"
              transform="rotate(42 90 90)"
              fill="none"
              stroke="currentColor"
              strokeWidth=".75"
              opacity=".6"
            />
            {[
              [20, 137],
              [160, 43],
              [149, 143],
              [31, 37],
            ].map(([x, y], i) => (
              <circle
                key={i}
                cx={x}
                cy={y}
                r={i === 0 || i === 3 ? 2 : 3.1}
                fill="white"
                stroke="currentColor"
                strokeWidth="2"
                className="spark"
              />
            ))}
          </g>
        </svg>
        <Icon size={42} strokeWidth={1.8} />
      </div>
      <h3>{name}</h3>
      <span>{role}</span>
    </div>
  );
});
const Waves = memo(function Waves({ eve }: { eve: boolean }) {
  return (
    <svg
      className="waves"
      viewBox="0 0 1000 160"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wave">
          <stop stopColor="#ae8aff" />
          <stop offset=".28" stopColor="#9d74ff" />
          <stop offset=".5" stopColor={eve ? "#fb4167" : "#45dfd1"} />
          <stop offset=".72" stopColor="#31e7ce" />
          <stop offset="1" stopColor="#34d399" />
        </linearGradient>
      </defs>
      <path d="M0 80H1000" stroke="url(#wave)" opacity=".9" className="beam" />
      {Array.from({ length: 23 }, (_, i) => {
        const d = Array.from({ length: 201 }, (_, k) => {
          const x = k / 200,
            y =
              Math.sin(x * Math.PI * 8 + i * 0.16) *
              Math.sin(Math.PI * x * 2) *
              Math.sin(Math.PI * (x * 4 + 0.25) + i * 0.08);
          return (
            (k ? "L" : "M") +
            5 * k +
            " " +
            (80 + y * (20 + i * 1.42)).toFixed(2)
          );
        }).join("");
        return (
          <path
            key={i}
            d={d}
            fill="none"
            stroke="url(#wave)"
            strokeWidth={i % 6 === 0 ? 1.55 : 0.7}
            opacity={i % 6 === 0 ? 0.78 : 0.34}
          />
        );
      })}
      <path
        d="M0 80H1000"
        stroke="white"
        opacity=".7"
        strokeDasharray="3 46"
        className="stream"
      />
    </svg>
  );
});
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
  const scale = measuring ? 0.35 + (0.65 * Math.abs(u - 0.5)) / 0.14 : 1;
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
          color: intercept && u >= 0.5 ? "#ff6984" : "#aefdfa",
          transform: "translate(-50%, -50%) scale(" + scale + ")",
        }}
      >
        {state ? <Wheel state={state} size={34} /> : <Radio />}
      </div>
      {(view === "Bob" || view === "Observer") && (
        <div
          className="analyzer"
          style={{
            transform: "rotate(" + (r.bob.basis === "X" ? -45 : 0) + "deg)",
          }}
        />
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
const descriptions = [
  "",
  "Alice generates a random bit for each photon.",
  "Alice chooses a random Z (+) or X (×) basis for every bit.",
  "Each bit and basis maps to one of four polarizations.",
  "Bob independently chooses a measurement basis for each photon.",
  "Only bases are shared. Independent choices match about half the time.",
  "A random sample is revealed and removed to estimate QBER.",
  "Compare the sample error rate with the configured threshold.",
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
        <svg
          className="stars"
          viewBox="0 0 1000 330"
          preserveAspectRatio="none"
        >
          {dust.map(([cx, cy, r, opacity], i) => (
            <circle
              key={i}
              {...{ cx, cy, r, opacity }}
              fill={i % 3 ? "#9ad6f4" : "#e5d0ff"}
            />
          ))}
        </svg>
        <div className="sceneHead">
          <span className="inline-flex gap-2 items-center">
            <Activity size={17} className="teal" /> Quantum channel
          </span>
          <span className="mono muted ml-auto">
            <span className="text-white">{fmt(sent)}</span> /{" "}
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
          <Waves eve={eve} />
          {stage !== 4 &&
            [32, 68].map((x) => (
              <span
                key={x}
                className="bead"
                style={{ left: x + "%", color: x < 50 ? "#aa81ff" : "#42ffda" }}
              />
            ))}
          <Orb color="#b599ff" name="Alice" role="Sender" />
          {eve && <Orb color="#ff5471" name="Eve" role="Eavesdropper" />}
          <Orb color="#46e3b4" name="Bob" role="Receiver" />
          <Flight />
        </div>
        <div className={"classical " + (classical ? "communicating" : "")}>
          <span />
          <div>
            <LockKeyhole size={13} />
            Authenticated classical channel
          </div>
          <span />
        </div>
      </div>
      <div className="deck">
        {(demo || stage > 0 || status === "Failed") && (
          <div className="caption" aria-live="polite">
            <span>
              {demo
                ? "Live demo · " + (scene + 1) + "/" + demoSteps.length
                : stage
                  ? "Step " + stage
                  : "Worker error"}
            </span>
            {status === "Failed"
              ? "Could not prepare the run. Please retry."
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
                      <b className="red">Disturbed</b>
                    ) : (
                      "Unchanged"
                    )}
                  </>
                )}
                → Bob {last.readout} ({last.bob.basis})
                {last.error && (
                  <b className="red">
                    Bit error ·{" "}
                    {last.bob.bit !== last.readout
                      ? "noise flip"
                      : "Eve’s wrong basis randomized Bob’s result"}
                  </b>
                )}
              </div>
            )}
            {run && stage >= 6 && (
              <div className="mt-1">
                {view === "Observer" && (
                  <>
                    Sifted QBER {run.summary.actual?.toFixed(2) ?? "—"}
                    {run.summary.actual !== null ? "%" : ""} ·{" "}
                  </>
                )}
                Sample{" "}
                {run.summary.estimate === null
                  ? "unavailable"
                  : run.summary.estimate.toFixed(2) + "%"}
                {stage === 7 && " · " + run.summary.decision}
              </div>
            )}
          </div>
        )}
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
              <span>{stage > i + 1 ? <Check size={13} /> : i + 1}</span>
              <span className="longLabel">{label}</span>
              <span className="shortLabel">
                {["Bits", "Bases", "Prep", "Send", "Sift", "QBER", "Key"][i]}
              </span>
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
      <span className="mono">{stage === 5 ? "Bases" : "Sample"}</span>
      {run.photons.slice(0, 16).map((p, i) => (
        <motion.span
          key={p.id}
          initial={{ opacity: 0.25, y: -4 }}
          animate={{
            opacity: p.match ? 1 : 0.33,
            y: 0,
            scale: p.match ? 1 : 0.8,
          }}
          transition={{ delay: i * 0.025 }}
          className={
            !p.match ? "muted" : stage === 6 && p.sampled ? "gold" : "green"
          }
          title={"Photon " + p.id}
        >
          {stage === 6 && p.sampled
            ? p.alice.bit + "/" + p.readout
            : p.alice.basis + p.bob.basis}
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
      {run.photons.slice(0, 32).map((r, i) => (
        <motion.div
          key={r.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.025 }}
        >
          <b>{r.alice.bit}</b>
          {stage >= 2 && <span>{r.alice.basis}</span>}
          {stage >= 3 && <Wheel state={r.alice} />}
        </motion.div>
      ))}
      {run.photons.length > 32 && <span>+{fmt(run.photons.length - 32)}</span>}
    </div>
  );
}
