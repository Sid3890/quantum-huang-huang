import { useState } from "react";
import { ArrowRight, ArrowLeft, Eye, Shuffle } from "lucide-react";
import {
  prepare,
  probability,
  measure,
  type Basis,
  type Bit,
  type State,
} from "@/engine/quantum";
import { randomSource } from "@/engine/random";
import { expected } from "@/engine/statistics";
import { Modal, Wheel, Slider, pct, describeState } from "./common";
const lessons = [
  [
    "Quantum cryptography",
    "Alice and Bob use individual photons to establish shared random bits. An authenticated public channel lets them check for disturbance. They never send a complete key over it.",
  ],
  [
    "A qubit in two bases",
    "A qubit is a normalized pair of amplitudes. Here the polarization of a photon carries it. Z measures horizontal or vertical. X measures the two diagonals. Choose a state to inspect it.",
  ],
  [
    "Superposition and collapse",
    "A state definite in Z is an equal superposition in X. A measurement yields one outcome and leaves the photon in that state. Measuring again in the same basis repeats the result.",
  ],
  [
    "Why Eve cannot copy a photon",
    "The no-cloning theorem rules out a perfect universal copier for unknown quantum states. BB84 uses nonorthogonal states. Eve cannot keep a perfect copy and forward an untouched original. Measuring in the wrong basis changes what Bob receives.",
  ],
  [
    "Basis reconciliation",
    "Alice and Bob announce bases only. Their independent choices agree about half the time. Select Bob’s basis to see which measurements survive.",
  ],
  [
    "Estimating disturbance",
    "QBER is the fraction of compared bits that disagree. Publicly reveal a random sample of sifted bits, then remove it. With full interception and no noise, the expected sifted error rate is 25%.",
  ],
  [
    "From candidate to shared key",
    "A high sample QBER can come from Eve or noise. Abort if it exceeds the chosen limit. A low estimate can miss errors. Real BB84 authenticates public discussion, reconciles errors and uses privacy amplification to compress away possible information held by Eve.",
  ],
  [
    "Polarization playground",
    "Choose the preparation and analyzers, then predict Bob’s readout. Each reveal samples a fresh measurement using the Born rule.",
  ],
];
function Choice({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="choice">
      <span>{label}</span>
      <div>
        {options.map((v) => (
          <button
            key={v}
            aria-pressed={v === value}
            className={v === value ? "picked" : ""}
            onClick={() => onChange(v)}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}
function Playground() {
  const [bit, setBit] = useState<Bit>(0),
    [alice, A] = useState<Basis>("Z"),
    [eve, E] = useState<Basis | "Off">("X"),
    [bob, B] = useState<Basis>("Z");
  const [prediction, predict] = useState(""),
    [result, show] = useState<{ eve: State | null; bob: State } | null>(null);
  const state = prepare(bit, alice);
  const p =
    eve === "Off"
      ? probability(state, bob, 0)
      : ([0, 1] as const).reduce<number>(
          (sum, b) =>
            sum +
            probability(state, eve, b) * probability(prepare(b, eve), bob, 0),
          0,
        );
  function reveal() {
    const rng = randomSource();
    const resent = eve === "Off" ? null : measure(state, eve, rng);
    show({ eve: resent, bob: measure(resent ?? state, bob, rng) });
  }
  return (
    <>
      <div className="choices">
        {[
          ["Alice’s bit", String(bit), ["0", "1"]],
          ["Alice’s basis", alice, ["Z", "X"]],
          ["Eve’s basis", eve, ["Off", "Z", "X"]],
          ["Bob’s basis", bob, ["Z", "X"]],
        ].map(([name, v, options], i) => (
          <Choice
            key={String(name)}
            label={String(name)}
            value={String(v)}
            options={options as string[]}
            onChange={(v) => {
              show(null);
              predict("");
              if (!i) setBit(Number(v) as Bit);
              else [A, E, B][i - 1](v as Basis);
            }}
          />
        ))}
      </div>
      <div className="diagram">
        <Wheel size={52} state={state} />
        <ArrowRight />
        {eve !== "Off" && (
          <>
            {result?.eve ? (
              <Wheel size={52} state={result.eve} />
            ) : (
              <span className="red">Eve · {eve}</span>
            )}
            <ArrowRight />
          </>
        )}
        {result ? (
          <Wheel state={result.bob} size={52} />
        ) : (
          <span>Bob · {bob}</span>
        )}
      </div>
      <Choice
        label="Predict Bob’s bit"
        options={["0", "1"]}
        value={prediction}
        onChange={(v) => {
          predict(v);
          show(null);
        }}
      />
      <button className="primary" disabled={!prediction} onClick={reveal}>
        <Eye size={16} />
        {result ? "Measure again" : "Reveal measurement"}
      </button>
      {result && (
        <div className="stack panel">
          <h3>
            {prediction === String(result.bob.bit)
              ? "Correct"
              : "Different outcome"}{" "}
            · Bob read {result.bob.bit}
          </h3>
          <p>
            {result.eve &&
              "Eve read " +
                result.eve.bit +
                " and resent " +
                result.eve.ket +
                ". "}
            Alice → Bob overall probabilities
          </p>
          <code>
            P(0) = {p} · P(1) = {1 - p}
          </code>
          <p>
            For the state arriving at Bob, P(0) = |⟨0 in {bob} |{" "}
            {(result.eve ?? state).ket.slice(1)}|² ={" "}
            {probability(result.eve ?? state, bob, 0)}.{" "}
            {result.eve &&
              "The overall probabilities average over both possible Eve outcomes."}
          </p>
        </div>
      )}
    </>
  );
}
export function Learn({ close }: { close: () => void }) {
  const [page, go] = useState(0),
    [index, choose] = useState(0),
    [basis, setBasis] = useState<Basis>("Z"),
    [attack, setAttack] = useState(100);
  const states = [
      prepare(0, "Z"),
      prepare(1, "Z"),
      prepare(0, "X"),
      prepare(1, "X"),
    ],
    state = states[index];
  return (
    <Modal title="Learn BB84" close={close} wide>
      <div className="stack lesson">
        <div className="choice">
          <span className="teal mono">LESSON {page + 1} / 8</span>
          <button onClick={() => go(7)}>
            <Shuffle size={15} />
            Playground
          </button>
        </div>
        <h2>{lessons[page][0]}</h2>
        <p>{lessons[page][1]}</p>
        {page < 5 && (
          <>
            <div className="diagram">
              {states.map((s, i) => (
                <button
                  key={i}
                  onClick={() => choose(i)}
                  className={index === i ? "picked" : ""}
                >
                  <Wheel state={s} size={40} />
                  {s.ket}
                </button>
              ))}
            </div>
            <div className="mono teal text-center">{describeState(state)}</div>
            {page >= 2 && (
              <>
                <Choice
                  label={page === 3 ? "Eve’s basis" : "Bob’s basis"}
                  options={["Z", "X"]}
                  value={basis}
                  onChange={(v) => setBasis(v as Basis)}
                />
                {page === 4 ? (
                  <h3 className="teal">
                    {basis === state.basis
                      ? "Keep · bases match"
                      : "Discard · bases differ"}
                  </h3>
                ) : (
                  <code>
                    P(0) = |⟨0 in {basis} | ψ⟩|² ={" "}
                    {probability(state, basis, 0)} · P(1) ={" "}
                    {probability(state, basis, 1)}
                  </code>
                )}
              </>
            )}
          </>
        )}
        {page === 5 && (
          <>
            <code>
              ½ wrong Eve basis × ½ wrong Bob bit given a matching Alice/Bob
              basis and wrong Eve basis = ¼
            </code>
            <Slider
              label="Interception probability"
              value={attack}
              onChange={setAttack}
              max={100}
            />
            <h3 className="teal">
              Expected sifted QBER · {pct(expected(attack / 100, 0))}
            </h3>
          </>
        )}
        {page === 6 && (
          <p>
            The simulator’s 11% threshold is illustrative. Security depends on
            the model, post-processing and finite-key bounds.
          </p>
        )}
        {page === 7 && <Playground />}
        <div className="flex justify-between mt-2">
          <button
            className="secondary"
            disabled={!page}
            onClick={() => go(page - 1)}
          >
            <ArrowLeft size={15} />
            Back
          </button>
          <button
            className="primary"
            onClick={() => (page === 7 ? close() : go(page + 1))}
          >
            {page === 7 ? "Finish" : "Next"}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </Modal>
  );
}
