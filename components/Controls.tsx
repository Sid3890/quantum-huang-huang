import { useState } from "react";
import { Pause, Play, RotateCcw, SlidersHorizontal } from "lucide-react";
import { qber } from "@/engine/statistics";
import { useSim } from "@/state/playback";
import { Modal, Ruler, Select, Slider, fmt } from "./common";
import { Dial } from "./Dial";

const counts = [20, 50, 100, 500, 1000];
const speeds = [0.25, 0.5, 1, 2, 4];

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
function EveControls() {
  const eve = useSim((s) => s.settings.eve),
    reads = useSim((s) => s.settings.interception),
    { setEve, configure } = useSim.getState();
  return (
    <div className={"tap" + (eve ? " on" : "")}>
      <div className="lever">
        <Toggle label="Eve" active={eve} onClick={() => setEve(!eve)} />
        <span className={"mono " + (eve ? "signal" : "muted")}>
          {eve ? "EVE ON" : "EVE OFF"}
        </span>
      </div>
      <Dial
        label="Eve reads"
        value={reads}
        disabled={!eve}
        onChange={(interception) => configure({ interception })}
      />
    </div>
  );
}
function Progress() {
  const run = useSim((s) => s.run),
    sent = useSim((s) => s.sent),
    count = useSim((s) => s.settings.count),
    limit = useSim((s) => s.settings.threshold);
  const last = run?.photons[sent - 1],
    rate = last ? qber(last.sampleErrors, last.compared) : null;
  return (
    <div className="progress">
      <div>
        <span>
          <b className="mono">{fmt(sent)}</b> of {fmt(count)} photons sent
        </span>
        <span>
          Error rate (QBER){" "}
          <b
            className={
              "mono live" + (rate !== null && rate > limit ? " signal" : "")
            }
          >
            {rate === null ? "—" : rate.toFixed(1) + "%"}
          </b>
        </span>
      </div>
      <Ruler value={sent} max={count} />
    </div>
  );
}
/** The one bar of controls under the scene. */
export function Console({ result }: { result?: () => void }) {
  const status = useSim((s) => s.status),
    { toggle, step, finish, reset } = useSim.getState();
  const [settings, open] = useState(false);
  const running = status === "running",
    done = status === "done";
  return (
    <div className="console">
      <button className="primary" onClick={toggle}>
        {running ? (
          <Pause size={16} />
        ) : done ? (
          <RotateCcw size={16} />
        ) : (
          <Play size={16} />
        )}
        {
          {
            idle: "Send photons",
            running: "Pause",
            paused: "Resume",
            done: "Send again",
          }[status]
        }
      </button>
      <div className="keys">
        <button onClick={step} disabled={running || done}>
          Send one
        </button>
        {result ? (
          <button onClick={result}>Show result</button>
        ) : (
          <button onClick={finish} disabled={done}>
            Skip to result
          </button>
        )}
        <button onClick={reset} disabled={status === "idle"}>
          Reset
        </button>
      </div>
      <Progress />
      <EveControls />
      <button
        className="icon"
        aria-label="Settings"
        title="Settings"
        onClick={() => {
          if (running) toggle();
          open(true);
        }}
      >
        <SlidersHorizontal size={16} />
      </button>
      {settings && <SettingsDialog close={() => open(false)} />}
    </div>
  );
}
function SettingsDialog({ close }: { close: () => void }) {
  const s = useSim((x) => x.settings),
    speed = useSim((x) => x.speed),
    { configure, setSpeed } = useSim.getState();
  return (
    <Modal title="Settings" close={close}>
      <div className="stack">
        <div className="choose">
          <span>Photons to send</span>
          <Select
            label="Photons to send"
            value={fmt(s.count)}
            options={counts.map(fmt)}
            onChange={(v) => configure({ count: Number(v.replace(",", "")) })}
          />
        </div>
        <div className="choose">
          <span>Speed</span>
          <Select
            label="Speed"
            value={speed + "×"}
            options={speeds.map((v) => v + "×")}
            onChange={(v) => setSpeed(parseFloat(v))}
          />
        </div>
        <Slider
          label="Channel noise"
          value={s.noise}
          max={20}
          onChange={(noise) => configure({ noise })}
        />
        <details className="advanced">
          <summary>Advanced</summary>
          <div className="stack">
            <Slider
              label="Kept bits used for the check"
              value={s.sample}
              max={100}
              onChange={(sample) => configure({ sample })}
            />
            <Slider
              label="Error limit"
              value={s.threshold}
              max={50}
              onChange={(threshold) => configure({ threshold })}
            />
            <p>
              11% is the usual limit for this method. Real systems work out
              their own.
            </p>
            <div className="flex justify-between items-center">
              Repeat the same random run
              <Toggle
                label="Repeat the same random run"
                active={s.seed !== undefined}
                onClick={() =>
                  configure({ seed: s.seed === undefined ? 42 : undefined })
                }
              />
            </div>
            {s.seed !== undefined && (
              <label>
                Seed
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
          </div>
        </details>
        <p>Changing anything except speed starts a new run.</p>
        <button className="primary" onClick={close}>
          Done
        </button>
      </div>
    </Modal>
  );
}
