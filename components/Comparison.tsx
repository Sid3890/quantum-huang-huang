import { useState, useMemo, type ReactNode } from "react";
import {
  Table2,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Copy,
  KeyRound,
} from "lucide-react";
import { access } from "@/engine/visibility";
import { keys, type Photon } from "@/engine/simulate";
import { useSim, type View } from "@/state/playback";
import { describeState, Wheel, fmt, Modal, pct } from "./common";

const labels = [
  "Photon index",
  "Alice’s bits",
  "Alice’s bases",
  "Original polarization",
  "Eve’s bases",
  "Eve’s measured bits",
  "Resent polarization",
  "Bob’s bases",
  "Bob’s measured bits",
  "Basis match",
  "Sifted bits",
  "Sampled bits",
  "Error status",
  "Remaining key",
];
function values(
  r: Photon,
  view: View,
  stage: number,
  sent: number,
  detail = false,
) {
  const a = access(r, view, stage, sent);
  const bits =
    a.aliceBit && a.bobBit
      ? r.alice.bit + " / " + r.readout
      : a.aliceBit
        ? r.alice.bit
        : a.bobBit
          ? r.readout
          : null;
  const mark = (v: boolean) =>
    detail ? v ? "Yes" : "No" : v ? <Check size={16} /> : <X size={15} />;
  const wheel = (s: Photon["alice"]) =>
    detail ? describeState(s) : <Wheel state={s} />;
  return [
    r.id,
    a.aliceBit ? r.alice.bit : null,
    a.aliceBasis ? r.alice.basis : null,
    a.aliceState ? wheel(r.alice) : null,
    a.eve ? r.eve?.basis : null,
    a.eve ? r.eve?.bit : null,
    a.eve && r.eve ? wheel(r.eve) : null,
    a.bobBasis ? r.bob.basis : null,
    a.bobBit ? r.readout : null,
    a.match ? mark(r.match) : null,
    a.match && r.match ? bits : null,
    a.sample && r.sampled ? bits : null,
    a.error && r.match ? (r.error ? "Error" : "OK") : null,
    a.remaining && r.match && !r.sampled ? bits : null,
  ];
}
function Journey({ r, close }: { r: Photon; close: () => void }) {
  const view = useSim((s) => s.view),
    stage = useSim((s) => s.stage),
    sent = useSim((s) => s.sent);
  const a = access(r, view, stage, sent);
  return (
    <Modal title={"Photon #" + r.id + " · " + view} close={close}>
      <div className="stack">
        <div>
          {values(r, view, stage, sent, true).map((val, i) =>
            val != null && i > 0 ? (
              <div key={i} className="inspect">
                <span>{labels[i]}</span>
                <b className="mono">{val}</b>
              </div>
            ) : null,
          )}
        </div>
        {a.eve && (
          <p>
            {!r.eve
              ? "No interception."
              : a.aliceBasis
                ? r.eve.basis === r.alice.basis
                  ? "Eve measured in the preparation basis and resent the same state."
                  : "Eve measured in the opposite basis. Her random outcome set a new polarization."
                : "Eve measured this photon and prepared a replacement."}
          </p>
        )}
        {view === "Observer" && a.bobBit && (
          <p>
            Bob’s basis{" "}
            {r.bob.basis === (r.eve ?? r.alice).basis
              ? "matched the arriving state, giving a deterministic"
              : "differed from the arriving state, giving a random"}{" "}
            result of {r.bob.bit}.{" "}
            {r.bob.bit !== r.readout
              ? "Noise flipped it to " + r.readout + "."
              : "No noise flip occurred."}{" "}
            {!r.match
              ? "The bases differ, so this bit is excluded from QBER."
              : r.error
                ? "The final bit differs from Alice’s and counts as an error."
                : "The final bit agrees with Alice’s."}
          </p>
        )}
        <p>
          Only information available at this step is shown. Paired bits are
          Alice / Bob.
        </p>
      </div>
    </Modal>
  );
}
export function Comparison() {
  const run = useSim((s) => s.run),
    settings = useSim((s) => s.settings),
    stage = useSim((s) => s.stage),
    view = useSim((s) => s.view),
    sent = useSim((s) => s.sent);
  const [manual, pageTo] = useState<number | null>(null),
    [id, inspect] = useState<number | null>(null);
  const limit = 32,
    lastPage = Math.ceil(settings.count / limit) - 1;
  const page = Math.min(
    lastPage,
    manual ?? (stage === 4 ? Math.floor(Math.max(0, sent - 1) / limit) : 0),
  );
  const start = page * limit,
    n = Math.min(limit, settings.count - start);
  const rows = Array.from({ length: n }, (_, i) => run?.photons[start + i]);
  const cells = rows.map((r) => (r ? values(r, view, stage, sent) : []));
  return (
    <section className="panel comparison">
      <div className="heading">
        <h2>
          <Table2 />
          Photon comparison
        </h2>
        <div className="flex gap-2 items-center muted mono">
          <button
            className="plain"
            aria-label="Previous page"
            disabled={!page}
            onClick={() => pageTo(page - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          {fmt(start + 1)}–{fmt(start + n)} / {fmt(settings.count)}
          <button
            className="plain"
            aria-label="Next page"
            disabled={page === lastPage}
            onClick={() => pageTo(page + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <div className="scroll">
        <table>
          <tbody>
            {labels.map((name, j) => (
              <tr key={name}>
                <th>{name}</th>
                {rows.map((r, i) => {
                  let color = "";
                  if (r) {
                    const a = access(r, view, stage, sent);
                    if (a.eve && r.eve && (j === 0 || (j >= 4 && j <= 6)))
                      color = "purple";
                    if (a.match && !r.match) color = "discarded";
                    if (a.match && r.match && j >= 9) color = "green";
                    if (a.sample && r.sampled) color = "gold";
                    if (a.error && r.match && [1, 8, 10, 12, 13].includes(j))
                      color = r.error ? "error" : "green";
                  }
                  const val: ReactNode = j === 0 ? start + i + 1 : cells[i][j];
                  return (
                    <td key={start + i} className={color}>
                      <button
                        disabled={!r}
                        aria-label={
                          "Inspect photon " + (start + i + 1) + " " + name
                        }
                        onClick={() => {
                          if (useSim.getState().status === "Running")
                            useSim.getState().toggle();
                          inspect(start + i);
                        }}
                      >
                        {val ?? <span className="empty">–</span>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="legend">
        {["Intercepted", "Matched", "Discarded", "Sampled", "Error"].map(
          (l, i) => (
            <span
              key={l}
              className={["purple", "green", "muted", "gold", "red"][i]}
            >
              ● <span>{l}</span>
            </span>
          ),
        )}
        <span className="ml-auto">
          Select a column to inspect · Paired bits show Alice / Bob
        </span>
      </div>
      {id !== null && run?.photons[id] && (
        <Journey r={run.photons[id]} close={() => inspect(null)} />
      )}
    </section>
  );
}
export function Outcome() {
  const run = useSim((s) => s.run),
    stage = useSim((s) => s.stage),
    view = useSim((s) => s.view);
  const pair = useMemo(
    () => (run && stage === 7 ? keys(run) : null),
    [run, stage],
  );
  const [copied, copy] = useState("");
  if (!run || stage < 6) return null;
  const s = run.summary,
    abort = s.decision === "Exchange aborted";
  return (
    <section className="panel outcome stack">
      <h2 className={abort ? "red" : "teal"}>
        <KeyRound />
        {stage === 6 ? "Error estimation" : s.decision}
      </h2>
      <p>
        Sample QBER = {s.sampleErrors} / {s.compared}{" "}
        {s.compared ? "× 100 = " + pct(s.estimate) : "· No usable sample"}.{" "}
        {s.compared} publicly compared bits removed.{" "}
        {s.estimate === null
          ? "No decision can be made."
          : (abort ? "Above" : "At or below") +
            " the " +
            run.settings.threshold +
            "% warning threshold."}{" "}
        {view === "Observer" && "Actual sifted QBER " + pct(s.actual) + "."}
      </p>
      {pair &&
        s.remaining > 0 &&
        (["Alice", "Bob"] as const).map((name) => {
          if (view !== "Observer" && view !== name) return null;
          const value = pair[name === "Alice" ? "alice" : "bob"];
          return (
            <div key={name} className="key">
              <b>
                {name} · {abort ? "Rejected bits" : "Remaining bits"}
              </b>
              <code>{value}</code>
              {!abort && s.estimate !== null && (
                <button
                  className="plain"
                  aria-label={"Copy " + name + " bits"}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(value);
                      copy(name);
                    } catch {
                      copy("blocked");
                    }
                  }}
                >
                  {copied === name ? <Check size={16} /> : <Copy size={16} />}
                </button>
              )}
            </div>
          );
        })}
      {copied === "blocked" && <p>Select the bits to copy them manually.</p>}
      <p>
        {s.estimate !== null &&
          s.compared < 20 &&
          "A small sample can miss errors. "}
        Elevated QBER indicates disturbance. Noise can also cause errors. A
        candidate still requires error reconciliation, privacy amplification and
        authenticated classical communication. This educational threshold
        depends on the security model and finite-key analysis.
      </p>
    </section>
  );
}
