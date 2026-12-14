import { useState } from "react";
import { useSim } from "@/state/playback";
import { Modal, Select, Slider, fmt } from "./common";
import {
  ChevronRight,
  SlidersHorizontal,
  Zap,
  VenetianMask,
  Settings2,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Gauge,
  RefreshCw,
} from "lucide-react";
const counts = [8, 16, 32, 64, 128, 256, 1024];
function Toggle({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      className="switch"
      role="switch"
      aria-checked={active}
      aria-label={label}
      onClick={onClick}
    >
      <span />
    </button>
  );
}
export function Controls() {
  const s = useSim((x) => x.settings),
    configure = useSim((x) => x.configure),
    fast = useSim((x) => x.fast),
    demo = useSim((x) => !!x.demo);
  const [advanced, open] = useState(false),
    [custom, setCustom] = useState(false);
  const view = useSim((x) => x.view);
  const isCustom = (custom && !demo) || !counts.includes(s.count);
  if (view !== "Observer")
    return (
      <aside className="panel stack">
        <h2>{view}’s notebook</h2>
        <p>
          {view === "Alice"
            ? "You know the bits and preparation bases you chose. Bob’s readouts remain private except for the public sample."
            : view === "Bob"
              ? "You know each basis you used and the bit you recorded. Alice’s preparation is private until public discussion."
              : "You know the basis and outcome of your own measurements. You can listen to public discussion without changing it."}
        </p>
        <h3>Public discussion</h3>
        <p>
          Step 5 reveals the bases. Step 6 reveals only sampled bits. Dashes in
          the comparison table indicate unavailable data.
        </p>
        <button
          className="advanced mt-auto"
          onClick={() => useSim.setState({ view: "Observer" })}
        >
          Return to observer controls
          <ChevronRight size={15} />
        </button>
      </aside>
    );
  return (
    <aside className="panel settings">
      <h2 className="flex items-center gap-2.5">
        <SlidersHorizontal className="teal" size={18} />
        Simulation controls
      </h2>
      <fieldset disabled={demo}>
        <div className="photons">
          <span>
            Number of photons {isCustom && <small>· 1–100,000</small>}
          </span>
          <div className="flex items-center gap-2">
            <Select
              value={isCustom ? "Custom" : fmt(s.count)}
              label="Number of photons"
              options={[...counts.map(fmt), "Custom"]}
              onChange={(v) => {
                setCustom(v === "Custom");
                if (v !== "Custom")
                  configure({ count: Number(v.replace(",", "")) });
              }}
            />
            {isCustom && (
              <input
                key={String(demo) + String(demo ? s.count : "")}
                aria-label="Custom photon count"
                type="number"
                min="1"
                max="100000"
                defaultValue={s.count}
                onChange={(e) => {
                  if (e.target.validity.valid && e.target.value)
                    configure({ count: +e.target.value });
                }}
                onBlur={(e) => (e.target.value = String(s.count))}
              />
            )}
          </div>
        </div>
        <div className="eveGroup">
          <div className="flex justify-between items-center">
            <strong className="flex items-center gap-2">
              <VenetianMask className="red" size={20} />
              Eve mode
            </strong>
            <Toggle
              label="Eve mode"
              active={s.eve}
              onClick={() => configure({ eve: !s.eve })}
            />
          </div>
          <Slider
            label="Interception probability"
            value={s.eve ? s.interception : 0}
            max={100}
            color="var(--rose)"
            disabled={!s.eve}
            onChange={(interception) => configure({ interception })}
          />
        </div>
        <Slider
          label="Channel noise"
          value={s.noise}
          max={20}
          onChange={(noise) => configure({ noise })}
        />
        <div className="flex justify-between items-center">
          <strong className="flex items-center gap-2">
            <Zap size={17} className="muted" />
            Fast simulation
          </strong>
          <Toggle
            label="Fast simulation"
            active={fast}
            onClick={() =>
              useSim.setState((state) => ({
                fast: !fast,
                elapsed:
                  state.stage === 4
                    ? (state.sent / state.settings.count) *
                      (fast ? state.settings.count * 1500 : 120)
                    : 0,
              }))
            }
          />
        </div>
        <button className="advanced" onClick={() => open(true)}>
          <Settings2 size={17} />
          Advanced settings
          <ChevronRight className="ml-auto" size={16} />
        </button>
      </fieldset>
      {advanced && (
        <Modal title="Advanced settings" close={() => open(false)}>
          <div className="stack">
            <p>Changing the experiment resets the current run.</p>
            <Slider
              label="Public sample"
              value={s.sample}
              max={100}
              onChange={(sample) => configure({ sample })}
            />
            <Slider
              label="QBER warning threshold"
              value={s.threshold}
              max={100}
              onChange={(threshold) => configure({ threshold })}
            />
            <p>
              The 11% default is educational. The applicable limit depends on
              the security model, post-processing and finite-key analysis.
            </p>
            <div className="flex justify-between items-center">
              Educational seed
              <Toggle
                label="Educational seed"
                active={s.seed !== undefined}
                onClick={() =>
                  configure({ seed: s.seed === undefined ? 42 : undefined })
                }
              />
            </div>
            {s.seed !== undefined && (
              <label>
                Repeatable seed (0–4294967295)
                <input
                  className="mt-2"
                  type="number"
                  min={0}
                  max={4294967295}
                  defaultValue={s.seed}
                  onChange={(e) => {
                    if (e.target.value && e.target.validity.valid)
                      configure({ seed: +e.target.value });
                  }}
                  onBlur={(e) => (e.target.value = String(s.seed))}
                />
              </label>
            )}
            <button className="primary" onClick={() => open(false)}>
              Done
            </button>
          </div>
        </Modal>
      )}
    </aside>
  );
}
export function Transport() {
  const status = useSim((s) => s.status),
    stage = useSim((s) => s.stage),
    demo = useSim((s) => !!s.demo),
    speed = useSim((s) => s.speed);
  const { toggle, jump, skip, replay } = useSim.getState();
  const running = status === "Running",
    busy = status === "Preparing",
    completed = status === "Complete";
  return (
    <div className="transport">
      <button className="primary" onClick={toggle} disabled={busy}>
        {running ? (
          <Pause fill="currentColor" size={16} />
        ) : completed ? (
          <RotateCcw size={17} />
        ) : busy ? (
          <RefreshCw className="animate-spin" size={16} />
        ) : (
          <Play size={16} fill="currentColor" />
        )}
        {running
          ? "Pause"
          : busy
            ? "Preparing…"
            : completed
              ? "Replay"
              : status === "Paused"
                ? "Resume"
                : status === "Failed"
                  ? "Retry"
                  : "Start simulation"}
      </button>
      {demo ? (
        <>
          <button className="secondary" onClick={skip} disabled={completed}>
            Skip <SkipForward size={15} />
          </button>
          <button
            className="icon"
            title="Replay demo"
            aria-label="Replay demo"
            onClick={replay}
          >
            <RotateCcw size={16} />
          </button>
        </>
      ) : (
        <>
          <button
            className="icon"
            title="Previous step"
            aria-label="Previous step"
            disabled={stage <= 1}
            onClick={() => jump(stage - 1)}
          >
            <SkipBack size={16} />
          </button>
          <button
            className="icon"
            title="Next step"
            aria-label="Next step"
            disabled={busy || stage === 7}
            onClick={() => jump(stage + 1)}
          >
            <SkipForward size={16} />
          </button>
        </>
      )}
      <div className="ml-auto">
        <Select
          icon={<Gauge size={17} />}
          label="Animation speed"
          value={speed + "×"}
          options={["0.25×", "0.5×", "1×", "1.5×", "2×", "4×", "8×"]}
          onChange={(v) => useSim.setState({ speed: parseFloat(v) })}
        />
      </div>
    </div>
  );
}
