import { useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useSim } from "@/state/playback";
import { Modal, Select, Slider, fmt } from "./common";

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
export function EveSwitch() {
  const eve = useSim((s) => s.settings.eve),
    setEve = useSim((s) => s.setEve);
  return (
    <div className="eveSwitch">
      <span className={"mono " + (eve ? "signal" : "muted")}>
        {eve ? "EVE ON" : "EVE OFF"}
      </span>
      <Toggle label="Eve" active={eve} onClick={() => setEve(!eve)} />
    </div>
  );
}
export function Transport() {
  const status = useSim((s) => s.status),
    { toggle, step, finish, reset } = useSim.getState();
  const [advanced, open] = useState(false);
  const running = status === "running",
    done = status === "done";
  return (
    <div className="transport">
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
      <button className="quiet" onClick={step} disabled={running || done}>
        Send one
      </button>
      <button className="quiet" onClick={finish} disabled={done}>
        Skip to result
      </button>
      <button className="quiet" onClick={reset} disabled={status === "idle"}>
        Reset
      </button>
      <button
        className="quiet"
        onClick={() => {
          if (running) toggle();
          open(true);
        }}
      >
        Settings
      </button>
      {advanced && <SettingsDialog close={() => open(false)} />}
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
              label="Photons Eve intercepts"
              value={s.interception}
              max={100}
              color="var(--signal)"
              onChange={(interception) => configure({ interception })}
            />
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
