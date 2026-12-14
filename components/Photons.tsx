import { Fragment, useState } from "react";
import { useSim } from "@/state/playback";
import { fmt } from "./common";
import { filter, story } from "./story";

const RECENT = 40;
export function Photons() {
  const run = useSim((s) => s.run),
    sent = useSim((s) => s.sent),
    running = useSim((s) => s.status === "running");
  const [open, setOpen] = useState<number | null>(null),
    [all, showAll] = useState(false);
  const limit = all && !running ? sent : Math.min(sent, RECENT);
  const rows = run ? run.photons.slice(sent - limit, sent).reverse() : [];
  const changes = new Map(
    run?.settings.changes?.map((c) => [c.at + 1, c.eve]) ?? [],
  );
  return (
    <section className="photonList">
      <div className="heading">
        <h2>Every photon</h2>
        <span className="muted">Select a row to read its story</span>
      </div>
      <div className="scroll" tabIndex={0} role="region" aria-label="Photons">
        <table>
          <thead>
            <tr>
              <th>Photon</th>
              <th>Alice’s bit</th>
              <th>Alice’s filter</th>
              <th>Bob’s filter</th>
              <th>Bob read</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <Fragment key={p.id}>
                <tr
                  className={p.match ? "" : "discarded"}
                  onClick={() => setOpen(open === p.id ? null : p.id)}
                >
                  <td>
                    <button
                      aria-expanded={open === p.id}
                      aria-label={"Photon " + p.id}
                    >
                      {p.id}
                    </button>
                  </td>
                  <td>{p.alice.bit}</td>
                  <td>{filter[p.alice.basis]}</td>
                  <td>{filter[p.bob.basis]}</td>
                  <td>
                    <span className={p.error ? "error" : ""}>{p.readout}</span>
                  </td>
                  <td className="result">
                    {!p.match
                      ? "Thrown away"
                      : (p.error ? "Error" : "Kept") +
                        (p.sampled ? ", checked" : "")}
                  </td>
                </tr>
                {open === p.id && (
                  <tr className="note">
                    <td colSpan={6}>{story(p)}</td>
                  </tr>
                )}
                {changes.has(p.id) && (
                  <tr className="note">
                    <td colSpan={6} className="signal">
                      Eve {changes.get(p.id) ? "enabled" : "disabled"} at photon{" "}
                      {p.id}
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <p className="placeholder">Each photon is listed here as it lands.</p>
        )}
        {sent > RECENT && !running && (
          <button className="plain showAll" onClick={() => showAll(!all)}>
            {all ? `Show the last ${RECENT}` : `Show all ${fmt(sent)}`}
          </button>
        )}
      </div>
    </section>
  );
}
