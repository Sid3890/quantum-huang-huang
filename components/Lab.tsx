import { useState } from "react";
import { Download, Play } from "lucide-react";
import { experiments } from "@/engine/experiments";
import { compute } from "@/state/compute";
import { download, type Result } from "@/state/export";
import { Meter, fmt, pct, reason, verdict } from "./common";
import { Lines } from "./Lines";
import { Stage } from "./Stage";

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

function Single({ result }: { result: Result }) {
  const abort = result.decision === "Exchange aborted";
  return (
    <div className="outcome">
      <div>
        <span className="muted">Error rate (QBER)</span>
        <b className={"mono rate" + (abort ? " signal" : "")}>
          {result.estimate === null ? "—" : result.estimate.toFixed(1) + "%"}
        </b>
        <Meter rate={result.estimate} limit={11} />
      </div>
      <div>
        <h3 className={abort ? "signal" : ""}>{verdict(result)}</h3>
        <p>{reason(result, 11)}</p>
      </div>
    </div>
  );
}
function Several({ results }: { results: Result[] }) {
  const sweep = new Set(results.map((r) => r.count)).size === 1;
  const levels = sweep ? [...new Set(results.map((r) => r.noise))] : [0];
  return (
    <div>
      <p>
        {sweep
          ? "The more Eve reads, the more errors appear. Noise raises the starting point, so it can be mistaken for her."
          : "With few photons the error rate jumps around. With thousands it settles near 25%."}
      </p>
      <div className={"charts" + (sweep ? "" : " one")}>
        {levels.map((noise) => (
          <div key={noise}>
            <h3>
              {sweep
                ? noise
                  ? `With ${noise}% noise`
                  : "Without noise"
                : "Error rate by number of photons"}
            </h3>
            <Lines
              bySize={!sweep}
              interception={sweep}
              data={results
                .filter((r) => !sweep || r.noise === noise)
                .map((r) => ({
                  x: sweep ? r.interception : r.count,
                  Observed: r.actual,
                  Expected: r.expected,
                }))}
            />
          </div>
        ))}
      </div>
      <div className="legend">
        <span>
          <i /> Measured
        </span>
        <span>
          <i className="dashed" /> Expected
        </span>
        <span className="muted">
          {sweep
            ? "Across: share of photons Eve reads. Up: error rate."
            : "Across: photons sent. Up: error rate."}
        </span>
      </div>
    </div>
  );
}

export function Lab({ active }: { active: boolean }) {
  const [selected, select] = useState(0),
    [busy, setBusy] = useState(false),
    [results, setResults] = useState<Result[]>([]),
    [error, fail] = useState(false);
  const experiment = experiments[selected],
    { configs } = experiment;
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
    } catch {
      fail(true);
    } finally {
      setBusy(false);
    }
  }
  const own = results.filter((r) => r.experiment === experiment.name),
    latest = own.filter((r) => r.batch === own[0].batch);
  const attacks = configs.map((c) => (c.eve ? c.interception : 0)),
    noises = configs.map((c) => c.noise),
    eve = Math.max(...attacks) / 100,
    noise = Math.max(...noises);
  return (
    <>
      <div className="title">
        <div>
          <h1>Experiments</h1>
          <p>
            Send thousands of photons at once. Pick a question, run it, and read
            the answer.
          </p>
        </div>
      </div>
      <div className="lab">
        <div className="experiments" role="group" aria-label="Experiments">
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
        <section className="panel bench" aria-label={experiment.name}>
          <div className="benchTop">
            <h2>{experiment.question}</h2>
            <button className="primary" onClick={execute} disabled={busy}>
              <Play size={16} />
              {busy
                ? "Sending…"
                : own.length
                  ? "Repeat experiment"
                  : "Run experiment"}
            </button>
          </div>
          {active && (
            <Stage
              eve={eve}
              noise={noise / 20}
              busy={busy}
              roles={{
                Alice: `Sends ${span(
                  configs.map((c) => c.count),
                  fmt,
                )}`,
                Eve: eve ? `Reads ${span(attacks, percent)}` : "Is away",
                Bob: noise ? `${span(noises, percent)} noise` : "No noise",
              }}
            />
          )}
          <div className="benchResult" aria-live="polite">
            {error && <p role="alert">Something went wrong. Run it again.</p>}
            {!latest.length ? (
              <p>Run the experiment to see the answer here.</p>
            ) : latest.length === 1 ? (
              <Single result={latest[0]} />
            ) : (
              active && <Several results={latest} />
            )}
          </div>
        </section>
      </div>
      {!!results.length && (
        <details className="more">
          <summary>
            Every run so far<span>Full numbers and downloads</span>
          </summary>
          <div className="panel runs">
            <div className="heading">
              <p>
                Measured errors count every kept bit. The decision uses only the
                half that Alice and Bob check in public, with an 11% limit.
              </p>
              <div className="actions">
                <button
                  className="quiet"
                  onClick={() => download(results, "csv")}
                >
                  <Download size={16} />
                  CSV
                </button>
                <button
                  className="quiet"
                  onClick={() => download(results, "json")}
                >
                  <Download size={16} />
                  JSON
                </button>
                <button
                  className="quiet"
                  disabled={busy}
                  onClick={() => setResults([])}
                >
                  Clear
                </button>
              </div>
            </div>
            <div
              className="scroll"
              tabIndex={0}
              role="region"
              aria-label="Runs"
            >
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
          </div>
        </details>
      )}
    </>
  );
}
