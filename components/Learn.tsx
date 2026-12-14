import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Play } from "lucide-react";
import { Dial } from "./Dial";
import { lightCss } from "./palette";
import type { Name } from "./Scene";
import {
  measure,
  prepare,
  probability,
  type Basis,
  type Bit,
} from "@/engine/quantum";
import { randomSource } from "@/engine/random";
import { defaults, simulate } from "@/engine/simulate";
import { expected } from "@/engine/statistics";
import { flightTime, frameAt, type Cast } from "@/state/timeline";
import { Choice, Meter, Modal } from "./common";
import { Shot, Token, Traveller } from "./Stage";
import { filter } from "./story";
import { Caption, Sign } from "./Words";

const basisOf = (sign: string): Basis => (sign === "+" ? "Z" : "X");
const signs = ["+", "×"];
const LIMIT = defaults.threshold;

function Angles() {
  const [bit, setBit] = useState<Bit>(0),
    [basis, setBasis] = useState<Basis>("X");
  const { angle } = prepare(bit, basis);
  return (
    <>
      <Shot
        away
        eve={0}
        subject="Alice"
        filters={{ Alice: basis, Eve: null, Bob: null }}
      >
        <Token x={0.26} angle={angle} className="turning" />
      </Shot>
      <Caption>
        {`A ${bit} through the ${filter[basis]} filter makes light at ${angle}°.`}
      </Caption>
      <div className="deck">
        <Choice
          label="Alice’s bit"
          tone="alice"
          options={["0", "1"]}
          value={String(bit)}
          onChange={(v) => setBit(Number(v) as Bit)}
        />
        <Choice
          label="Alice’s filter"
          tone="alice"
          options={signs}
          value={filter[basis]}
          onChange={(v) => setBasis(basisOf(v))}
        />
      </div>
    </>
  );
}

/** Send single photons and see what Bob reads. Each lesson frees other choices. */
function Sending({
  start,
  free,
  prompt,
  subject,
  guess = false,
  says,
}: {
  start: { bit: Bit; alice: Basis; eve: Basis | null; bob: Basis };
  free: ("alice" | "eve" | "bob")[];
  prompt: string;
  subject?: Name;
  guess?: boolean;
  says: (cast: Cast, guess: string) => string;
}) {
  const [setup, change] = useState(start),
    [guessed, setGuess] = useState(""),
    [cast, send] = useState<Cast | null>(null),
    [elapsed, setElapsed] = useState(0),
    [maths, showMaths] = useState(false),
    [reads, setReads] = useState<{ bit: Bit; wrong: boolean }[]>([]);
  const sent = prepare(setup.bit, setup.alice);
  useEffect(() => {
    if (!cast) return;
    let frame = 0,
      began: number | null = null;
    function update(now: number) {
      began ??= now;
      // Lessons repeat single photons, so they move faster than a run.
      const ms = (now - began) * 4;
      setElapsed(ms);
      if (ms < flightTime(cast!)) frame = requestAnimationFrame(update);
      else
        setReads((all) => [
          ...all.slice(-11),
          {
            bit: cast!.bob.bit,
            wrong:
              cast!.alice.basis === cast!.bob.basis &&
              cast!.alice.bit !== cast!.bob.bit,
          },
        ]);
    }
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [cast]);
  const landed = !!cast && frameAt(cast, elapsed).phase === "read";
  const flying = !!cast && elapsed < flightTime(cast);
  const set = (next: Partial<typeof setup>) => {
    change({ ...setup, ...next });
    setGuess("");
    send(null);
    setReads([]);
  };
  function launch() {
    const rng = randomSource(),
      eve = setup.eve && measure(sent, setup.eve, rng);
    setElapsed(0);
    send({ alice: sent, eve, bob: measure(eve ?? sent, setup.bob, rng) });
  }
  const zero = setup.eve
    ? ([0, 1] as const).reduce<number>(
        (sum, b) =>
          sum +
          probability(sent, setup.eve!, b) *
            probability(prepare(b, setup.eve!), setup.bob, 0),
        0,
      )
    : probability(sent, setup.bob, 0);
  return (
    <>
      <Shot
        aside={maths}
        away={!setup.eve}
        subject={flying ? undefined : subject}
        eve={setup.eve ? 1 : 0}
        filters={{ Alice: setup.alice, Eve: setup.eve, Bob: setup.bob }}
      >
        {cast && <Traveller photon={cast} elapsed={elapsed} />}
      </Shot>
      <Caption live="polite">{landed ? says(cast, guessed) : prompt}</Caption>
      <div className="deck">
        {free.includes("alice") && (
          <>
            <Choice
              label="Alice’s bit"
              tone="alice"
              options={["0", "1"]}
              value={String(setup.bit)}
              onChange={(v) => set({ bit: Number(v) as Bit })}
            />
            <Choice
              label="Alice’s filter"
              tone="alice"
              options={signs}
              value={filter[setup.alice]}
              onChange={(v) => set({ alice: basisOf(v) })}
            />
          </>
        )}
        {free.includes("eve") && (
          <Choice
            label="Eve’s filter"
            tone={setup.eve ? "signal" : ""}
            options={guess ? ["Away", ...signs] : signs}
            value={setup.eve ? filter[setup.eve] : "Away"}
            onChange={(v) => set({ eve: v === "Away" ? null : basisOf(v) })}
          />
        )}
        {free.includes("bob") && (
          <Choice
            label="Bob’s filter"
            tone="bob"
            options={signs}
            value={filter[setup.bob]}
            onChange={(v) => set({ bob: basisOf(v) })}
          />
        )}
        {guess && (
          <Choice
            label="Your guess"
            options={["0", "1"]}
            value={guessed}
            onChange={(v) => {
              setGuess(v);
              send(null);
            }}
          />
        )}
        <button
          className="primary"
          disabled={flying || (guess && !guessed)}
          onClick={launch}
        >
          <Play size={16} />
          Send a photon
        </button>
        <div className="reads">
          <span>Bob has read</span>
          <b className="mono">
            {reads.length
              ? reads.map((r, i) => (
                  <span key={i} className={r.wrong ? "error" : ""}>
                    {r.bit}
                  </span>
                ))
              : "—"}
          </b>
        </div>
        {guess && (
          <button className="plain" onClick={() => showMaths(true)}>
            Show the maths
          </button>
        )}
      </div>
      {maths && (
        <Modal title="The maths" drawer close={() => showMaths(false)}>
          <div className="maths">
            <p>
              Alice’s photon is in the state <code>{sent.ket}</code>.
            </p>
            <dl className="facts">
              <dt>Chance that Bob reads 0</dt>
              <dd className="mono">{zero}</dd>
              <dt>Chance that Bob reads 1</dt>
              <dd className="mono">{1 - zero}</dd>
            </dl>
            {setup.eve && <p>Averaged over both results Eve could get.</p>}
          </div>
        </Modal>
      )}
    </>
  );
}

const batch = () => simulate({ ...defaults, count: 16, eve: false }).photons;
function Matches() {
  const [photons, draw] = useState(batch),
    [round, again] = useState(0);
  const kept = photons.filter((p) => p.match).length;
  const row = (
    label: string,
    cell: (p: (typeof photons)[number]) => ReactNode,
  ) => (
    <tr>
      <th scope="row">{label}</th>
      {photons.map((p) => (
        <td key={p.id} className={p.match ? "match" : "discarded"}>
          {cell(p)}
        </td>
      ))}
    </tr>
  );
  return (
    <>
      <Shot away eve={0}>
        <div className="haul" key={round} aria-hidden="true">
          {photons.map((p, i) => (
            <span
              key={p.id}
              className={p.match ? "" : "lost"}
              style={{
                color: lightCss(p.alice.angle),
                animationDelay: i * 50 + "ms",
              }}
            >
              <svg viewBox="0 0 32 32" fill="none" stroke="currentColor">
                <path
                  d="M6 16h20"
                  strokeWidth="3"
                  strokeLinecap="round"
                  transform={`rotate(${-p.alice.angle} 16 16)`}
                />
              </svg>
            </span>
          ))}
        </div>
      </Shot>
      <Caption live="polite">
        {`${kept} of 16 filters matched. On average it is about half.`}
      </Caption>
      <div className="deck">
        <div className="strip" tabIndex={0} role="region" aria-label="Photons">
          <table>
            <tbody>
              {row("Alice’s filter", (p) => (
                <Sign sign={filter[p.alice.basis]} />
              ))}
              {row("Bob’s filter", (p) => (
                <Sign sign={filter[p.bob.basis]} />
              ))}
              {row("Kept bit", (p) => (p.match ? p.readout : "·"))}
            </tbody>
          </table>
        </div>
        <button
          className="primary"
          onClick={() => {
            draw(batch());
            again(round + 1);
          }}
        >
          <Play size={16} />
          Send 16 more
        </button>
      </div>
    </>
  );
}

function Errors() {
  const [attack, setAttack] = useState(100),
    [why, explain] = useState(false);
  const rate = expected(attack / 100, 0),
    over = rate > LIMIT;
  return (
    <>
      <Shot aside={why} away={!attack} eve={attack / 100} alarm={over} />
      <Caption>
        {!attack
          ? "Nobody is listening, so the kept bits agree. They can use the key."
          : over
            ? `That is over the ${LIMIT}% limit. Alice and Bob throw the key away.`
            : `That is under the ${LIMIT}% limit. Eve could go unnoticed, so real systems add more protection.`}
      </Caption>
      <div className="deck">
        <div className="tap">
          <Dial label="Eve reads" value={attack} onChange={setAttack} />
        </div>
        <div className="expect">
          <div>
            Expected error rate (QBER)
            <b className={"mono figure" + (over ? " signal" : "")}>
              {rate.toFixed(1)}%
            </b>
          </div>
          <Meter rate={rate} limit={LIMIT} />
        </div>
        <button className="plain" onClick={() => explain(true)}>
          Why 25%?
        </button>
      </div>
      {why && (
        <Modal title="Why 25%?" drawer close={() => explain(false)}>
          <div className="maths">
            <dl className="facts">
              <dt>Eve picks the wrong filter</dt>
              <dd className="mono">½</dd>
              <dt>That gives Bob a wrong bit</dt>
              <dd className="mono">× ½</dd>
              <dt>Kept bits that are wrong</dt>
              <dd className="mono signal">= ¼</dd>
            </dl>
            <p>
              Noise causes errors too, so a high rate is a warning and not
              proof.
            </p>
            <p>
              Real systems also confirm who they are talking to, fix leftover
              errors, and shorten the key until anything Eve learned is useless.
            </p>
          </div>
        </Modal>
      )}
    </>
  );
}

const lessons: {
  name: string;
  title: string;
  text: string;
  body: ReactNode;
}[] = [
  {
    name: "Light",
    title: "Light can carry a bit",
    text: "A photon is a single particle of light, and it has an angle (polarization). Alice picks a bit and a filter (basis). Together they set that angle.",
    body: <Angles />,
  },
  {
    name: "Filters",
    title: "The wrong filter gives a random answer",
    text: "Bob needs a filter to read the photon. He does not know which one Alice used, so he has to guess. Here Alice sends a 1 through her + filter.",
    body: (
      <Sending
        key="filters"
        start={{ bit: 1, alice: "Z", eve: null, bob: "X" }}
        free={["bob"]}
        subject="Bob"
        prompt="Pick Bob’s filter and send a few photons."
        says={(c) =>
          c.alice.basis === c.bob.basis
            ? "Same filter as Alice, so Bob always reads her 1."
            : `Different filter, so Bob’s ${c.bob.bit} is pure chance. Send another.`
        }
      />
    ),
  },
  {
    name: "Matches",
    title: "Keep only the matches",
    text: "Afterwards, Alice and Bob say which filters they used, but never the bits. They keep the photons where the filters match (sifting) and throw away the rest.",
    body: <Matches />,
  },
  {
    name: "Eve",
    title: "Eve has to guess too",
    text: "Eve cannot copy a photon. She has to read it with a filter, then send Bob a new one (intercept and resend). Here Alice sends a 0, and Bob uses the same filter as Alice.",
    body: (
      <Sending
        key="eve"
        start={{ bit: 0, alice: "Z", eve: "X", bob: "Z" }}
        free={["eve"]}
        subject="Eve"
        prompt="Pick Eve’s filter and send a few photons."
        says={(c) =>
          c.eve!.basis === c.alice.basis
            ? "Eve guessed right. She read the bit and left no trace."
            : c.bob.bit === c.alice.bit
              ? "Eve changed the light, but Bob read a 0 by luck. Send another."
              : "Eve changed the light (collapse), so Bob read a 1. That error can give her away."
        }
      />
    ),
  },
  {
    name: "Errors",
    title: "Errors give her away",
    text: "Alice and Bob compare some of their kept bits, then discard those. The more photons Eve reads, the more of them are wrong.",
    body: <Errors />,
  },
  {
    name: "Your turn",
    title: "Can you predict what Bob reads?",
    text: "Set the filters, guess Bob’s bit, then send the photon.",
    body: (
      <Sending
        key="turn"
        start={{ bit: 0, alice: "Z", eve: null, bob: "Z" }}
        free={["alice", "eve", "bob"]}
        guess
        prompt="Make your guess, then send the photon."
        says={(c, g) => {
          const hit = g === String(c.bob.bit);
          const sure =
            c.alice.basis === c.bob.basis &&
            (!c.eve || c.eve.basis === c.alice.basis);
          return (
            (hit ? "Correct. " : "Not this time. ") +
            `Bob read ${c.bob.bit}. ` +
            (sure
              ? "The filters line up, so he always will."
              : "A filter did not match, so it was a coin flip.")
          );
        }}
      />
    ),
  },
];

export function Learn({ finish }: { finish: () => void }) {
  const [page, go] = useState(0);
  const lesson = lessons[page],
    last = page === lessons.length - 1;
  return (
    <section aria-label="How it works" className="learn">
      <div className="intro" key={page} data-words>
        <h1>{lesson.title}</h1>
        <p>{lesson.text}</p>
      </div>
      <div className="deckArea">
        {lesson.body}
        <div className="foot">
          <button
            className="quiet"
            disabled={!page}
            onClick={() => go(page - 1)}
          >
            <ArrowLeft size={16} />
            Back
          </button>
          <div className="rail" role="group" aria-label="Lessons">
            {lessons.map((l, i) => (
              <button
                key={l.name}
                className={i <= page ? "reached" : ""}
                aria-current={i === page ? "step" : undefined}
                onClick={() => go(i)}
              >
                <span>{l.name}</span>
              </button>
            ))}
          </div>
          <button
            className="primary"
            onClick={() => (last ? finish() : go(page + 1))}
          >
            {last ? "Open the simulator" : "Next"}
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}
