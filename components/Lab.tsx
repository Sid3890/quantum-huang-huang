import { useState } from "react";
import { Download, FlaskConical, Play, RefreshCw } from "lucide-react";
import { experiments } from "@/engine/experiments";
import { compute } from "@/state/compute";
import { download, type Result } from "@/state/export";
import { fmt, pct } from "./common";
import { Lines } from "./Analytics";
export function Lab({ active }: { active: boolean }) {
  const [selected, select] = useState(0),
    [busy, setBusy] = useState(false),
    [results, setResults] = useState<Result[]>([]),
    [error, fail] = useState(false);
  const experiment = experiments[selected];
  async function execute() {
    setBusy(true);
    fail(false);
    try {
      const rows = await compute(experiment.configs);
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
  const latest = results.filter((r) => r.batch === results[0].batch);
  return (
    <>
      <div className="title">
        <h1>Experiment Lab</h1>
        <span className="muted">Web Worker · Independent trials</span>
      </div>
      <div className="experiments">
        {experiments.map((e, i) => (
          <button
            className={"panel " + (i === selected ? "picked" : "")}
            key={e.name}
            aria-pressed={i === selected}
            disabled={busy}
            onClick={() => select(i)}
          >
            <span className="mono teal">
              0{i + 1} /{" "}
              {e.configs.length === 1
                ? "10,000 photons"
                : e.configs.length + " runs"}
            </span>
            <h2>{e.name}</h2>
            <p>{e.detail}</p>
          </button>
        ))}
      </div>
      <div className="title">
        <button className="primary" onClick={execute} disabled={busy}>
          {busy ? (
            <RefreshCw size={16} className="animate-spin" />
          ) : (
            <Play size={16} />
          )}{" "}
          {busy
            ? "Computing…"
            : results[0]?.experiment === experiment.name
              ? "Repeat experiment"
              : "Run experiment"}
        </button>
        {!!results.length && (
          <div className="flex gap-2">
            <button
              className="secondary"
              onClick={() => download(results, "csv")}
            >
              <Download size={15} />
              CSV
            </button>
            <button
              className="secondary"
              onClick={() => download(results, "json")}
            >
              <Download size={15} />
              JSON
            </button>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => setResults([])}
            >
              Clear
            </button>
          </div>
        )}
      </div>
      {error && <p role="alert">The worker failed. Retry this experiment.</p>}
      <section className="panel">
        <div className="heading">
          <h2>
            <FlaskConical />
            Trial comparison
          </h2>
        </div>
        {results.length ? (
          <>
            <div className="scroll">
              <table className="results">
                <thead>
                  <tr>
                    {[
                      "Trial",
                      "Photons",
                      "Eve",
                      "Noise",
                      "Sifted",
                      "Expected",
                      "Observed",
                      "95% interval",
                      "Sample QBER",
                      "Bits left",
                      "Decision",
                    ].map((l) => (
                      <th key={l}>{l}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {results.map((r, i) => (
                    <tr key={i}>
                      <td>
                        #{r.batch} · {r.experiment}
                      </td>
                      <td>{fmt(r.count)}</td>
                      <td>{r.interception}%</td>
                      <td>{r.noise}%</td>
                      <td>{fmt(r.matches)}</td>
                      <td className="purple">{pct(r.expected)}</td>
                      <td className="teal">{pct(r.actual)}</td>
                      <td>{r.interval?.map(pct).join(" – ") ?? "—"}</td>
                      <td>{pct(r.estimate)}</td>
                      <td>{fmt(r.remaining)}</td>
                      <td
                        className={
                          r.decision === "Exchange aborted" ? "red" : ""
                        }
                      >
                        {r.decision}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="legend">
              Observed values use all sifted bits. Wilson 95% intervals estimate
              the underlying error probability. Decisions use only the 25%
              public sample and an 11% educational threshold.
            </p>
            {active && latest.length > 1 && (
              <div className="charts">
                {Array.from(new Set(latest.map((r) => r.noise))).map(
                  (noise) => {
                    const sweep = latest.length === 15;
                    return (
                      <div key={noise}>
                        <h3>
                          {sweep ? "Interception probability" : "Photon count"}{" "}
                          vs. QBER · {noise}% noise
                        </h3>
                        <Lines
                          bySize={!sweep}
                          interception={sweep}
                          data={latest
                            .filter((r) => r.noise === noise)
                            .map((r) => ({
                              x: sweep ? r.interception : r.count,
                              Observed: r.actual,
                              Expected: r.expected,
                            }))}
                        />
                      </div>
                    );
                  },
                )}
              </div>
            )}
          </>
        ) : (
          <p className="stack">
            Choose a preset and run it. Each trial stays here for comparison
            until you clear the table or reload.
          </p>
        )}
      </section>
    </>
  );
}
