import { motion } from "framer-motion";
import { qber } from "@/engine/statistics";
import type { Run } from "@/engine/simulate";
import { useSim } from "@/state/playback";
import { fmt, verdict } from "./common";

/** The meter runs from 0% to this rate. */
const SCALE = 50;
const percent = (n: number) => n.toFixed(1) + "%";

function reason(run: Run) {
  const s = run.summary,
    limit = run.settings.threshold;
  if (s.estimate === null) return "Alice and Bob had no kept bits to compare.";
  const result = `They compared ${fmt(s.compared)} kept bits and ${fmt(s.sampleErrors)} were wrong.`;
  if (s.decision === "Exchange aborted")
    return s.intercepted
      ? `${result} That is over the ${limit}% limit, because Eve’s wrong guesses changed the light.`
      : `${result} That is over the ${limit}% limit. This time the cause was noise, but they cannot tell the difference.`;
  if (s.intercepted)
    return `${result} Eve did read ${fmt(s.intercepted)} photons, but too few errors showed up. Send more photons, or let her listen for longer, and she is easier to catch.`;
  return `${result} Nothing disturbed the light enough to worry about, so ${fmt(s.remaining)} secret bits are left for the key.`;
}
/** Sifting at a glance: a bit for each photon kept, a dot for each thrown away. */
function KeptBits() {
  const run = useSim((s) => s.run),
    sent = useSim((s) => s.sent);
  const landed = run ? run.photons.slice(Math.max(0, sent - 48), sent) : [];
  return (
    <div className="kept" aria-hidden="true">
      {landed.map((p) => (
        <motion.span
          key={p.id}
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className={!p.match ? "discarded" : p.error ? "error" : ""}
        >
          {p.match ? p.readout : "·"}
        </motion.span>
      ))}
    </div>
  );
}
export function Readout() {
  const run = useSim((s) => s.run),
    sent = useSim((s) => s.sent),
    done = useSim((s) => s.status === "done"),
    threshold = useSim((s) => s.settings.threshold);
  const last = run?.photons[sent - 1];
  const rate = last ? qber(last.sampleErrors, last.compared) : null;
  const over = rate !== null && rate > threshold;
  const abort = run?.summary.decision === "Exchange aborted";
  return (
    <section className="readout" aria-label="Result">
      <div>
        <h2>Error rate (QBER)</h2>
        <b className={"mono rate" + (over ? " signal" : "")}>
          {rate === null ? "—" : percent(rate)}
        </b>
        <div className={"meter" + (over ? " signal" : "")}>
          <div
            style={{
              transform: `scaleX(${Math.min(1, (rate ?? 0) / SCALE)})`,
            }}
          />
          <i style={{ left: (100 * threshold) / SCALE + "%" }} />
        </div>
        <small style={{ marginLeft: (100 * threshold) / SCALE + "%" }}>
          {threshold}% limit
        </small>
      </div>
      <div className="verdict">
        <h2>Is anyone listening?</h2>
        <h3 role="status" className={done && abort ? "signal" : ""}>
          {done && run ? verdict(run.summary) : ""}
        </h3>
        <p>
          {done && run
            ? reason(run)
            : "Alice and Bob check half of the bits they keep. Too many errors means someone disturbed the light."}
        </p>
      </div>
      <div className="sifted">
        <h2>
          Kept bits <span className="mono">{fmt(last?.matches ?? 0)}</span>
        </h2>
        <KeptBits />
        <small>A dot is a photon they threw away.</small>
      </div>
    </section>
  );
}
