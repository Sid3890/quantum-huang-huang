"use client";
import { useEffect, useState } from "react";
import { useSim } from "@/state/playback";
import { Dust } from "@/components/Dust";
import { Channel } from "@/components/Channel";
import { Modal } from "@/components/common";
import { Lab } from "@/components/Lab";
import { Learn } from "@/components/Learn";

const glossary = [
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
const views = { sim: "Simulator", learn: "How it works", lab: "Experiments" };
type View = keyof typeof views;
export default function Page() {
  const [view, setView] = useState<View>("sim"),
    [words, explain] = useState(false);
  const open = (next: View) => {
    const { status, toggle } = useSim.getState();
    if (next !== "sim" && status === "running") toggle();
    setView(next);
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    if (view !== "sim") return;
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
  }, [view]);
  return (
    <>
      <Dust />
      <header>
        <div className="wrap">
          <div className="brand">
            Qubit<span>Quantum cryptography, step by step</span>
          </div>
          <nav>
            {(Object.keys(views) as View[]).map((v) => (
              <button
                key={v}
                className={v === view ? "chosen" : ""}
                aria-current={v === view ? "page" : undefined}
                onClick={() => open(v)}
              >
                {views[v]}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main className={view === "sim" ? "filled" : ""}>
        <div hidden={view !== "sim"}>
          <Channel explain={() => explain(true)} />
        </div>
        <div className="wrap" hidden={view !== "lab"}>
          <Lab active={view === "lab"} />
        </div>
        {view === "learn" && <Learn finish={() => open("sim")} />}
      </main>
      {words && (
        <Modal title="What the words mean" close={() => explain(false)}>
          <dl className="words">
            {glossary.map(([term, meaning]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{meaning}</dd>
              </div>
            ))}
          </dl>
          <p className="shortcuts">
            Keyboard: <kbd>Space</kbd> play or pause, <kbd>→</kbd> send one,{" "}
            <kbd>R</kbd> reset
          </p>
        </Modal>
      )}
    </>
  );
}
