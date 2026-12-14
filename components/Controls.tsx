import type { ReactNode } from "react";
import { Pause, Play, RotateCcw, SlidersHorizontal } from "lucide-react";
import { qber } from "@/engine/statistics";
import { useSim } from "@/state/playback";
import { Choice, Modal, Ruler, Slider, fmt } from "./common";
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
export function Console({
  result,
  settings,
}: {
  /** Brings back a hidden result. */
  result?: () => void;
  settings: () => void;
}) {
  const status = useSim((s) => s.status),
    { toggle, step, finish, reset } = useSim.getState();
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
          settings();
        }}
      >
        <SlidersHorizontal size={16} />
      </button>
    </div>
  );
}
/** One setting: the control, and a sentence saying what it does. */
function Setting({ note, children }: { note: string; children: ReactNode }) {
  return (
    <div className="setting">
      {children}
      <p>{note}</p>
    </div>
  );
}
export function SettingsDrawer({ close }: { close: () => void }) {
  const s = useSim((x) => x.settings),
    speed = useSim((x) => x.speed),
    { configure, setSpeed } = useSim.getState();
  return (
    <Modal title="Settings" drawer close={close}>
      <div className="settings">
        <Setting note="More photons make the check more certain. The run stays short.">
          <Choice
            label="Photons to send"
            value={fmt(s.count)}
            options={counts.map(fmt)}
            onChange={(v) => configure({ count: Number(v.replace(",", "")) })}
          />
        </Setting>
        <Setting note="Slow it down to follow each photon.">
          <Choice
            label="Speed"
            value={speed + "×"}
            options={speeds.map((v) => v + "×")}
            onChange={(v) => setSpeed(parseFloat(v))}
          />
        </Setting>
        <Setting note="Real cables flip some bits by accident. Watch the beam shake.">
          <Dial
            label="Channel noise"
            value={s.noise}
            max={20}
            step={1}
            onChange={(noise) => configure({ noise })}
          />
        </Setting>
        <details className="advanced">
          <summary>Advanced</summary>
          <div className="settings">
            <Setting note="Alice and Bob compare this share in public, then discard it.">
              <Dial
                label="Kept bits checked"
                value={s.sample}
                onChange={(sample) => configure({ sample })}
              />
            </Setting>
            <Setting note="Above this they throw the key away. 11% is the usual limit for this method.">
              <Slider
                label="Error limit"
                value={s.threshold}
                max={50}
                onChange={(threshold) => configure({ threshold })}
              />
            </Setting>
            <Setting note="Uses the same random choices every time, so you can compare runs.">
              <div className="flex justify-between items-center">
                <span>Repeat the same random run</span>
                <Toggle
                  label="Repeat the same random run"
                  active={s.seed !== undefined}
                  onClick={() =>
                    configure({ seed: s.seed === undefined ? 42 : undefined })
                  }
                />
              </div>
              {s.seed !== undefined && (
                <label className="seed">
                  Seed
                  <input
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
            </Setting>
          </div>
        </details>
        <p>Changing anything except speed starts a new run.</p>
      </div>
    </Modal>
  );
}
