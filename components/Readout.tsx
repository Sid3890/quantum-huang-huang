import { useState } from "react";
import { X } from "lucide-react";
import type { Run } from "@/engine/simulate";
import { useSim } from "@/state/playback";
import { Meter, Modal, fmt, reason, verdict } from "./common";
import { Photons } from "./Photons";
import { Words } from "./Words";

/** Sifting at a glance: a bit for each photon kept, a dot for each thrown away. */
function KeptBits({ run }: { run: Run }) {
  return (
    <div className="kept" aria-hidden="true">
      {run.photons.slice(-64).map((p) => (
        <span
          key={p.id}
          className={!p.match ? "discarded" : p.error ? "error" : ""}
        >
          {p.match ? p.readout : "·"}
        </span>
      ))}
    </div>
  );
}
/** The result of a run. It slides in over the scene when the run ends. */
export function Readout({
  run,
  open,
  close,
}: {
  run: Run | null;
  open: boolean;
  close: () => void;
}) {
  const [list, showList] = useState(false);
  const eve = useSim((s) => s.settings.eve),
    { setEve, toggle } = useSim.getState();
  const s = run?.summary,
    abort = s?.decision === "Exchange aborted";
  return (
    <aside className="result" aria-label="Result" inert={!open}>
      {run && s && (
        <>
          <button
            className="icon close"
            aria-label="Hide result"
            onClick={close}
          >
            <X size={16} />
          </button>
          <h2 className={abort ? "signal" : ""}>{verdict(s)}</h2>
          <p>
            <Words>{reason(s, run.settings.threshold)}</Words>
          </p>
          <div>
            <span className="muted">Error rate (QBER)</span>
            <b className={"mono rate" + (abort ? " signal" : "")}>
              {s.estimate === null ? "—" : s.estimate.toFixed(1) + "%"}
            </b>
            <Meter rate={s.estimate} limit={run.settings.threshold} />
          </div>
          <div>
            <span className="muted">
              Kept bits <span className="mono">{fmt(s.matches)}</span>
            </span>
            <KeptBits run={run} />
            <small>
              {run.photons.length > 64 && "The last 64 photons. "}A dot was
              thrown away. An underline is an error.
            </small>
          </div>
          <div className="next">
            <button
              className="primary"
              onClick={() => {
                setEve(!eve);
                toggle();
              }}
            >
              {eve ? "Try it without Eve" : "Try it with Eve"}
            </button>
            <button className="secondary" onClick={() => showList(true)}>
              See every photon
            </button>
          </div>
        </>
      )}
      {list && (
        <Modal title="Every photon" wide close={() => showList(false)}>
          <Photons />
        </Modal>
      )}
    </aside>
  );
}
