"use client";
import { useState } from "react";
import { useSim } from "@/state/playback";
import { Controls } from "@/components/Controls";
import { Channel } from "@/components/Channel";
import { Stats, Analytics } from "@/components/Analytics";
import { Comparison, Outcome } from "@/components/Comparison";
import { Lab } from "@/components/Lab";
import { Learn } from "@/components/Learn";

const words = [
  [
    "Photon",
    "A single particle of light. Each one carries one bit, a 0 or a 1.",
  ],
  [
    "Filter (basis)",
    "The way a photon is prepared or measured: upright (+) or diagonal (×). The wrong filter gives a random answer.",
  ],
  [
    "Keeping matches (sifting)",
    "Alice and Bob compare filters, not bits. They keep only the photons where both used the same one.",
  ],
  [
    "Error rate (QBER)",
    "How often Alice and Bob disagree on photons they kept. Full spying pushes it to about 25%.",
  ],
  [
    "BB84",
    "The name of this method. Charles Bennett and Gilles Brassard published it in 1984.",
  ],
];
export default function Page() {
  const [lab, setLab] = useState(false),
    [learn, setLearn] = useState(false);
  const status = useSim((s) => s.status),
    revision = useSim((s) => s.revision);
  const pause = () => {
    if (status === "Running") useSim.getState().toggle();
  };
  return (
    <>
      <header>
        <div className="wrap">
          <div className="brand">
            Qubit<span>Quantum cryptography, step by step</span>
          </div>
          <nav>
            <button
              className={!lab ? "chosen" : ""}
              onClick={() => setLab(false)}
            >
              Simulator
            </button>
            <button
              className={lab ? "chosen" : ""}
              onClick={() => {
                pause();
                setLab(true);
              }}
            >
              Experiments
            </button>
          </nav>
        </div>
      </header>
      <main className="wrap">
        <div hidden={lab}>
          <div className="title">
            <div>
              <h1>Can Alice and Bob tell if someone is listening?</h1>
              <p>
                Alice sends Bob a secret key, one particle of light at a time.
                Spying on the light changes it, and that leaves errors they can
                find.
              </p>
            </div>
            <div className="actions">
              <button
                className="primary"
                disabled={status === "Preparing"}
                onClick={() => void useSim.getState().start(1, true)}
              >
                Watch the demo
              </button>
              <button
                className="secondary"
                onClick={() => {
                  pause();
                  setLearn(true);
                }}
              >
                How it works
              </button>
            </div>
          </div>
          <div className="layout">
            <Channel />
            <Controls />
          </div>
          <Outcome key={"out" + revision} />
          <Stats />
          <details className="more">
            <summary>
              What do these words mean?<span>Five short definitions</span>
            </summary>
            <dl className="words">
              {words.map(([term, meaning]) => (
                <div key={term} className="contents">
                  <dt>{term}</dt>
                  <dd>{meaning}</dd>
                </div>
              ))}
            </dl>
          </details>
          <details className="more">
            <summary>
              See every photon<span>What each person sent and saw</span>
            </summary>
            <Comparison key={revision} />
          </details>
          <details className="more">
            <summary>
              See the charts<span>Error rate and key length</span>
            </summary>
            {!lab && <Analytics />}
          </details>
        </div>
        <div hidden={!lab}>
          <Lab active={lab} />
        </div>
      </main>
      {learn && <Learn close={() => setLearn(false)} />}
    </>
  );
}
