import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Shot, useReducedMotion } from "./Stage";

/** Each sentence, and what the scene does while it is read. */
const beats = [
  {
    says: "On an ordinary network, a spy can copy a message and nobody notices.",
    damage: 0,
    roles: {
      Alice: "Sends a message",
      Eve: "Copies it",
      Bob: "Suspects nothing",
    },
  },
  {
    says: "Light is different. Reading a photon can change it.",
    damage: 1,
    roles: { Alice: "Sends light", Eve: "Reads it", Bob: "Gets changed light" },
  },
  {
    says: "So Alice and Bob can catch the eavesdropper.",
    damage: 1,
    roles: { Alice: "Compares notes", Eve: "Is caught", Bob: "Finds errors" },
  },
];
const READ = 4200;

/** The problem in three sentences, told by the same scene the simulator uses. */
export function Opening({ start }: { start: () => void }) {
  // Reduced motion shows every sentence at once.
  const still = useReducedMotion(),
    [read, next] = useState(0),
    beat = still ? beats.length - 1 : read;
  useEffect(() => {
    const timers = beats
      .slice(1)
      .map((_, i) => setTimeout(() => next(i + 1), READ * (i + 1)));
    return () => timers.forEach(clearTimeout);
  }, []);
  return (
    <section
      aria-label="Opening"
      className={"opening" + (still ? " still" : "")}
    >
      <Shot
        eve={1}
        damage={beats[beat].damage}
        plain={beat === 0}
        alarm={beat === 2}
        roles={beats[beat].roles}
      />
      <h1 className="sr-only">{beats.map((b) => b.says).join(" ")}</h1>
      <div className="says" aria-hidden="true">
        {still ? (
          beats.map((b) => <p key={b.says}>{b.says}</p>)
        ) : (
          <p key={beat}>{beats[beat].says}</p>
        )}
      </div>
      <div className="begin" data-words>
        <button className="primary" onClick={start}>
          Start the simulation
          <ArrowRight size={16} />
        </button>
        <span>This is quantum key distribution (QKD). Try it yourself.</span>
      </div>
    </section>
  );
}
