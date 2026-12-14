"use client";
import { useEffect, useState } from "react";
import { useSim } from "@/state/playback";
import { Channel } from "@/components/Channel";
import { Photons } from "@/components/Photons";
import { Readout } from "@/components/Readout";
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
  const pause = () => {
    if (useSim.getState().status === "running") useSim.getState().toggle();
  };
  useEffect(() => {
    if (lab || learn) return;
    const press = (e: KeyboardEvent) => {
      const busy =
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector("dialog[open]") ||
        (e.target as HTMLElement).closest?.(
          "button, input, select, summary, a, [tabindex]",
        );
      if (busy) return;
      const { toggle, step, reset } = useSim.getState();
      const action = { " ": toggle, ArrowRight: step, r: reset, R: reset }[
        e.key
      ];
      if (!action) return;
      e.preventDefault();
      action();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [lab, learn]);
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
            <button
              onClick={() => {
                pause();
                setLearn(true);
              }}
            >
              How it works
            </button>
          </nav>
        </div>
      </header>
      <main>
        <div hidden={lab}>
          <div className="wrap title">
            <div>
              <h1>Can Alice and Bob tell if someone is listening?</h1>
              <p>
                Alice sends Bob a secret key, one particle of light at a time.
                Spying on the light changes it, and that leaves errors they can
                find.
              </p>
            </div>
          </div>
          <Channel />
          <div className="wrap">
            <Readout />
            <Photons />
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
            <p className="keys">
              Keyboard: <kbd>Space</kbd> play or pause, <kbd>→</kbd> send one,{" "}
              <kbd>R</kbd> reset
            </p>
          </div>
        </div>
        <div className="wrap" hidden={!lab}>
          <Lab active={lab} />
        </div>
      </main>
      {learn && <Learn close={() => setLearn(false)} />}
    </>
  );
}
