import type { ReactNode } from "react";
import { Modal } from "./common";

const ring = <circle cx="20" cy="20" r="15" className="line" />;
const at = (angle: number) => `var(--angle-${angle})`;
/** Word, meaning, and a small drawing on a 40 by 40 grid. */
const words: [string, string, ReactNode][] = [
  [
    "Photon",
    "A single particle of light. Each one carries one bit, a 0 or a 1.",
    <>
      {ring}
      <path d="M11 20h18" stroke={at(0)} />
    </>,
  ],
  [
    "Angle (polarization)",
    "The direction the light swings in. It is how a photon carries its bit.",
    <>
      <path d="M5 20h30" stroke={at(0)} />
      <path d="M9 31 31 9" stroke={at(45)} />
      <path d="M20 5v30" stroke={at(90)} />
      <path d="M9 9l22 22" stroke={at(135)} />
    </>,
  ],
  [
    "Filter (basis)",
    "The way a photon is prepared or measured: upright (+, rectilinear) or diagonal (×). The wrong filter gives a random answer.",
    <>
      <path d="M3 20h14" stroke={at(0)} />
      <path d="M10 13v14" stroke={at(90)} />
      <path d="M25 25 35 15" stroke={at(45)} />
      <path d="M25 15l10 10" stroke={at(135)} />
    </>,
  ],
  [
    "Eve (eavesdropper)",
    "Someone listening in on the line. She wants the key without being noticed.",
    <>
      <circle cx="20" cy="20" r="15" className="eve" />
      <circle cx="20" cy="20" r="5" className="eve" />
    </>,
  ],
  [
    "Read and replace (intercept and resend)",
    "Eve cannot copy a photon. She reads it, then sends Bob a new one set to whatever she saw.",
    <>
      <path d="M3 20h8M29 20h8" className="line" />
      <circle cx="20" cy="20" r="9" className="eve" />
      <path d="M16 24l8-8" stroke={at(45)} />
    </>,
  ],
  [
    "The light changes (collapse)",
    "Reading a photon with the wrong filter forces it to a new angle. The old one is gone for good.",
    <>
      <path d="M9 11v18" stroke={at(90)} />
      <path d="M16 20h7m-3-3 3 3-3 3" className="line" />
      <path d="M27 26 37 14" stroke={at(45)} />
    </>,
  ],
  [
    "Keeping matches (sifting)",
    "Alice and Bob compare filters, not bits. They keep only the photons where both used the same one.",
    <>
      <path d="M6 12h8m-4-4v8M6 28h8m-4-4v8" className="ink" />
      <path d="M26 12h8m-4-4v8M27 25l6 6m0-6-6 6" className="line" />
      <path d="M17 12h6" className="ink" />
    </>,
  ],
  [
    "Error rate (QBER)",
    "How often Alice and Bob disagree on photons they kept. It stands for quantum bit error rate. Full spying pushes it to about 25%.",
    <>
      <path d="M4 30V20M10 30v-5M16 30v-5" className="eve" />
      <path d="M22 30v-5M28 30v-5M34 30V20" className="line" />
      <path d="M13 32V10" className="ink" />
    </>,
  ],
  [
    "Quantum key distribution (QKD)",
    "Sharing a secret key using light, so that listening in leaves a trace.",
    <>
      <circle cx="8" cy="20" r="5" className="ink" />
      <circle cx="32" cy="20" r="5" className="ink" />
      <path d="M13 20c3-8 5-8 7 0s4 8 7 0" stroke={at(135)} />
    </>,
  ],
  [
    "BB84",
    "The name of this method. Charles Bennett and Gilles Brassard published it in 1984.",
    <>
      {ring}
      <path d="M20 11v9h7" className="ink" />
    </>,
  ],
];

export function Glossary({ close }: { close: () => void }) {
  return (
    <Modal title="What the words mean" drawer close={close}>
      <dl className="words">
        {words.map(([term, meaning, drawing]) => (
          <div key={term}>
            <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
              {drawing}
            </svg>
            <dt>{term}</dt>
            <dd>{meaning}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}
