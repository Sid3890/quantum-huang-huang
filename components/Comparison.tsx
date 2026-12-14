import { useState, useMemo, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Check, X, Copy } from "lucide-react";
import { access } from "@/engine/visibility";
import { keys, type Photon } from "@/engine/simulate";
import { useSim, type View } from "@/state/playback";
import { describeState, Wheel, fmt, Modal, pct, verdict } from "./common";

const labels = [
  "Photon",
  "Alice’s bit",
  "Alice’s filter",
  "Angle Alice sent",
  "Eve’s filter",
  "Eve’s reading",
  "Angle Eve sent on",
  "Bob’s filter",
  "Bob’s reading",
  "Filters match",
  "Kept bits",
  "Compared bits",
  "Correct?",
  "Key bits",
];
const symbol = { Z: "+", X: "×" };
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
    a.aliceBasis ? symbol[r.alice.basis] : null,
    a.aliceState ? wheel(r.alice) : null,
    a.eve && r.eve ? symbol[r.eve.basis] : null,
    a.eve ? r.eve?.bit : null,
    a.eve && r.eve ? wheel(r.eve) : null,
    a.bobBasis ? symbol[r.bob.basis] : null,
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
    <Modal title={"Photon #" + r.id} close={close}>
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
              ? "Eve did not touch this photon."
              : a.aliceBasis
                ? r.eve.basis === r.alice.basis
                  ? "Eve guessed the right filter, so the photon she sent on was unchanged."
                  : "Eve guessed the wrong filter, so the photon she sent on had a new angle."
                : "Eve measured this photon and prepared a replacement."}
          </p>
        )}
        {view === "Observer" && a.bobBit && (
          <p>
            Bob’s filter{" "}
            {r.bob.basis === (r.eve ?? r.alice).basis
              ? "matched the arriving photon, giving a certain"
              : "did not match the arriving photon, giving a random"}{" "}
            result of {r.bob.bit}.{" "}
            {r.bob.bit !== r.readout
              ? "Noise flipped it to " + r.readout + "."
              : "Noise did not change it."}{" "}
            {!r.match
              ? "Alice and Bob used different filters, so this photon is thrown away."
              : r.error
                ? "It differs from Alice’s bit, so it counts as an error."
                : "It agrees with Alice’s bit."}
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
        <h2>Every photon</h2>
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
                      color = "intercepted";
                    if (a.match && !r.match) color = "discarded";
                    if (a.match && r.match && j >= 9) color = "";
                    if (a.sample && r.sampled) color = "sampled";
                    if (a.error && r.match && [1, 8, 10, 12, 13].includes(j))
                      color = r.error ? "error" : color;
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
        {["Eve", "Kept", "Thrown away", "Compared", "Error"].map((l, i) => (
          <span
            key={l}
            className={["intercepted", "", "discarded", "sampled", "error"][i]}
          >
            <span>{l}</span>
          </span>
        ))}
        <span className="ml-auto">
          Select a photon for its story. Paired bits show Alice / Bob.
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
      <h2 className={abort ? "signal" : ""}>
        {stage === 6 ? "Checking for a listener" : verdict(s)}
      </h2>
      <p>
        {s.estimate === null
          ? "No kept bits were compared, so there is nothing to judge."
          : "Alice and Bob compared " +
            s.compared +
            " kept bits and found " +
            s.sampleErrors +
            " wrong. That is " +
            pct(s.estimate) +
            ", " +
            (abort ? "above" : "not above") +
            " the " +
            run.settings.threshold +
            "% limit."}{" "}
        {view === "Observer" &&
          "Across all kept bits the error rate is " + pct(s.actual) + "."}
      </p>
      {pair &&
        s.remaining > 0 &&
        (["Alice", "Bob"] as const).map((name) => {
          if (view !== "Observer" && view !== name) return null;
          const value = pair[name === "Alice" ? "alice" : "bob"];
          return (
            <div key={name} className="key">
              <b>
                {name}’s {abort ? "rejected bits" : "key"}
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
          "A small check can miss Eve. Send more photons for a firmer answer. "}
        Noise can cause errors too. Real systems also fix leftover errors and
        shorten the key before using it.
      </p>
    </section>
  );
}
