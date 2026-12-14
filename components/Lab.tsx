import { useState } from "react";
import { Download, List, Play, X } from "lucide-react";
import { experiments } from "@/engine/experiments";
import { compute } from "@/state/compute";
import { download, type Result } from "@/state/export";
import { Modal, fmt, pct } from "./common";
import { Findings, LIMIT, explain } from "./Findings";
import { Shot } from "./Stage";
import { Caption } from "./Words";

const columns = [
  "Run",
  "Photons",
  "Eve reads",
  "Noise",
  "Kept",
  "Expected errors",
  "Measured errors",
  "95% range",
  "Errors in check",
  "Bits left",
  "Decision",
];
const span = (values: number[], show: (n: number) => string) => {
  const low = Math.min(...values),
    high = Math.max(...values);
  return low === high ? show(low) : `${show(low)} to ${show(high)}`;
};
const percent = (n: number) => n + "%";

function Runs({
  results,
  clear,
  close,
}: {
  results: Result[];
  clear: () => void;
  close: () => void;
}) {
  return (
    <Modal title="Every run so far" wide close={close}>
      <div className="runs">
        <p>
          Measured errors count every kept bit. The decision uses only the half
          that Alice and Bob check in public, with an {LIMIT}% limit.
        </p>
        <div className="scroll" tabIndex={0} role="region" aria-label="Runs">
          <table className="results">
            <thead>
              <tr>
                {columns.map((l) => (
                  <th key={l}>{l}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {results.map((r, i) => (
                <tr key={i}>
                  <td>
                    {r.batch}. {r.experiment}
                  </td>
                  <td>{fmt(r.count)}</td>
                  <td>{r.interception}%</td>
                  <td>{r.noise}%</td>
                  <td>{fmt(r.matches)}</td>
                  <td className="muted">{pct(r.expected)}</td>
                  <td>{pct(r.actual)}</td>
                  <td>{r.interval?.map(pct).join(" – ") ?? "—"}</td>
                  <td>{pct(r.estimate)}</td>
                  <td>{fmt(r.remaining)}</td>
                  <td
                    className={
                      r.decision === "Exchange aborted" ? "signal" : ""
                    }
                  >
                    {r.decision}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="actions">
          <button
            className="secondary"
            onClick={() => download(results, "csv")}
          >
            <Download size={16} />
            CSV
          </button>
          <button
            className="secondary"
            onClick={() => download(results, "json")}
          >
            <Download size={16} />
            JSON
          </button>
          <button className="quiet" onClick={clear}>
            Clear
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** Questions on the left, the setup in the scene, the answer on the right. */
export function Lab({
  results,
  setResults,
}: {
  /** Kept by the page, so leaving this screen does not lose them. */
  results: Result[];
  setResults: (next: (prior: Result[]) => Result[]) => void;
}) {
  const [selected, choose] = useState(() =>
      Math.max(
        0,
        experiments.findIndex((e) => e.name === results[0]?.experiment),
      ),
    ),
    [busy, setBusy] = useState(false),
    [error, fail] = useState(false),
    [hidden, hide] = useState(false),
    [list, showList] = useState(false);
  const experiment = experiments[selected],
    { configs } = experiment;
  const select = (i: number) => {
    choose(i);
    hide(false);
    fail(false);
  };
  async function execute() {
    setBusy(true);
    fail(false);
    try {
      const rows = await compute(configs);
      setResults((prior) => [
        ...rows.map((r) => ({
          ...r,
          experiment: experiment.name,
          batch: (prior[0]?.batch ?? 0) + 1,
        })),
        ...prior,
      ]);
      hide(false);
    } catch {
      fail(true);
    } finally {
      setBusy(false);
    }
  }
  const own = results.filter((r) => r.experiment === experiment.name),
    latest = own.filter((r) => r.batch === own[0].batch),
    open = !!latest.length && !hidden;
  const attacks = configs.map((c) => (c.eve ? c.interception : 0)),
    noises = configs.map((c) => c.noise),
    eve = Math.max(...attacks) / 100;
  const setup = {
    Photons: span(
      configs.map((c) => c.count),
      fmt,
    ),
    "Eve reads": span(attacks, percent),
    Noise: span(noises, percent),
    "Error limit": percent(LIMIT),
  };
  return (
    <section aria-label="Experiments" className={"lab" + (open ? " open" : "")}>
      <Shot
        shelf
        aside={open}
        away={!eve}
        eve={eve}
        noise={Math.max(...noises) / 20}
        busy={busy}
      />
      <div className="intro">
        <h1>Experiments</h1>
        <p data-words>Pick a question, run it, and read the answer.</p>
        <div className="questions" role="group" aria-label="Questions">
          {experiments.map((e, i) => (
            <button
              key={e.name}
              aria-pressed={i === selected}
              disabled={busy}
              onClick={() => select(i)}
            >
              <b>{e.name}</b>
              <span>{e.detail}</span>
            </button>
          ))}
        </div>
      </div>
      <p role="status" className="sr-only">
        {latest.length ? explain(latest).answer : ""}
      </p>
      <div className="deckArea">
        <Caption alarm={error} live={error ? "polite" : undefined}>
          {error
            ? "Something went wrong. Run it again."
            : busy
              ? "Sending the photons."
              : experiment.question}
        </Caption>
        <div className="console">
          <button className="primary" onClick={execute} disabled={busy}>
            <Play size={16} />
            {busy
              ? "Sending…"
              : own.length
                ? "Repeat experiment"
                : "Run experiment"}
          </button>
          <dl className="setup">
            {Object.entries(setup).map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd className="mono">{value}</dd>
              </div>
            ))}
          </dl>
          {!!latest.length && hidden && (
            <button className="secondary" onClick={() => hide(false)}>
              Show result
            </button>
          )}
          <button
            className="icon"
            aria-label="Every run so far"
            title="Every run so far"
            disabled={!results.length}
            onClick={() => showList(true)}
          >
            <List size={16} />
          </button>
        </div>
      </div>
      <aside className="result" aria-label="Result" inert={!open}>
        {!!latest.length && (
          <>
            <button
              className="icon close"
              aria-label="Hide result"
              onClick={() => hide(true)}
            >
              <X size={16} />
            </button>
            <Findings question={experiment.question} results={latest} />
            <div className="next">
              <button
                className="primary"
                onClick={() => select((selected + 1) % experiments.length)}
              >
                Next question
              </button>
              <button className="secondary" onClick={() => showList(true)}>
                See every run
              </button>
            </div>
          </>
        )}
      </aside>
      {list && (
        <Runs
          results={results}
          clear={() => {
            setResults(() => []);
            showList(false);
          }}
          close={() => showList(false)}
        />
      )}
    </section>
  );
}
