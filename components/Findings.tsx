import type { Result } from "@/state/export";
import { Words } from "./Words";
import { fmt } from "./common";

export const LIMIT = 11;
const stopped = (r: Result) => r.decision === "Exchange aborted";
/** Wrong bits in every 100, rounded so it never contradicts the decision. */
const wrong = (r: Result) => {
  const n = Math.round(r.estimate ?? 0);
  return stopped(r) ? Math.max(LIMIT + 1, n) : Math.min(LIMIT, n);
};
export const isSweep = (results: Result[]) =>
  new Set(results.map((r) => r.count)).size === 1;

/** The answer to the question, then the reason, in everyday words. */
export function explain(results: Result[]): {
  answer: string;
  why: string;
  alarm?: boolean;
} {
  if (results.length > 1)
    return isSweep(results)
      ? {
          answer: "No. Both just look like wrong bits.",
          why: `They only see the total. So over ${LIMIT} in 100, they throw the key away, whatever the cause.`,
        }
      : {
          answer: "Thousands. Small checks run on luck.",
          why: "Eve read every photon here, so about 25 bits in 100 should be wrong. With only a few to go on, luck can fool you.",
        };
  const [r] = results,
    alarm = stopped(r);
  if (!r.intercepted) {
    if (alarm)
      return {
        alarm,
        answer: "Yes. Noise alone set off the alarm.",
        why: "Nobody was listening, but too many bits flipped by accident. Alice and Bob cannot tell the difference, so they throw the key away.",
      };
    return r.noise
      ? {
          answer: "A little, but not enough to raise the alarm.",
          why: `Nobody was listening. The poor line flipped a few bits by accident, but that is under the limit of ${LIMIT} in 100, so the key can still be used.`,
        }
      : {
          answer: "No errors, so the key is safe.",
          why: "Nobody touched the light on the way, so Bob read every kept bit exactly as Alice sent it.",
        };
  }
  if (!alarm)
    return {
      answer: "Yes, this time she slipped by.",
      why: `Eve left no more than ${LIMIT} wrong bits in 100, so nobody noticed. Sending more photons makes luck like this rarer.`,
    };
  return r.interception === 100
    ? {
        alarm,
        answer: "About 1 wrong bit in 4. Eve is caught.",
        why: "Eve has to guess which filter to use. Half her guesses are wrong, and each wrong guess turns Bob’s reading into a coin flip. Half of a half is 1 in 4.",
      }
    : {
        alarm,
        answer: "No. Reading half still gives her away.",
        why: `Reading less light leaves fewer wrong bits, but still more than the limit of ${LIMIT} in 100. Alice and Bob throw the key away.`,
      };
}

/** A hundred bits, with the wrong ones crossed out. */
function Hundred({ result }: { result: Result }) {
  const n = wrong(result),
    at = (i: number) => [(i % 20) * 15 + 7.5, Math.floor(i / 20) * 15 + 7.5];
  // Steps of 37 visit all 100 places once, so the crosses look scattered.
  const bad = new Set(Array.from({ length: n }, (_, i) => (i * 37 + 8) % 100));
  let crosses = "";
  for (const i of bad) {
    const [x, y] = at(i);
    crosses += `M${x - 4} ${y - 4}l8 8m0-8l-8 8`;
  }
  return (
    <figure className="hundred">
      <figcaption>
        {n ? (
          <>
            Out of every 100 bits they compared,{" "}
            <b className={stopped(result) ? "signal" : ""}>
              about {n} {n === 1 ? "was" : "were"} wrong
            </b>
            .
          </>
        ) : (
          <>
            Out of every 100 bits they compared, <b>none were wrong</b>.
          </>
        )}
      </figcaption>
      <svg viewBox="0 0 300 75" aria-hidden="true">
        {Array.from({ length: 100 }, (_, i) => {
          const [x, y] = at(i);
          return bad.has(i) ? null : <circle key={i} cx={x} cy={y} r={2.5} />;
        })}
        <path d={crosses} />
      </svg>
    </figure>
  );
}
function One({ result }: { result: Result }) {
  return (
    <>
      <Hundred result={result} />
      <dl className="facts">
        <dt>Error rate (QBER), limit {LIMIT}%</dt>
        <dd className={"mono" + (stopped(result) ? " signal" : "")}>
          {result.estimate === null ? "—" : result.estimate.toFixed(1) + "%"}
        </dd>
        <dt>Secret bits left for the key</dt>
        <dd className="mono">
          {stopped(result) ? "0" : fmt(result.remaining)}
        </dd>
      </dl>
    </>
  );
}

const share: Record<number, string> = {
  0: "Nothing",
  25: "A quarter",
  50: "Half",
  75: "Most",
  100: "Everything",
};
const line: Record<number, string> = {
  0: "Clean line",
  5: "Some noise",
  10: "Heavy noise",
};
const outcome = (r: Result) =>
  r.interception
    ? stopped(r)
      ? "Eve caught"
      : "Eve missed"
    : stopped(r)
      ? "False alarm"
      : "All clear";
/** What happened for every mix of Eve and noise. */
function Grid({ results }: { results: Result[] }) {
  const noises = [...new Set(results.map((r) => r.noise))],
    reads = [...new Set(results.map((r) => r.interception))];
  return (
    <table className="mix">
      <caption>Wrong bits in every 100, and what happened</caption>
      <thead>
        <tr>
          <th scope="col">Eve reads</th>
          {noises.map((n) => (
            <th scope="col" key={n}>
              {line[n] ?? n + "%"}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {reads.map((share0) => (
          <tr key={share0}>
            <th scope="row">{share[share0] ?? share0 + "%"}</th>
            {noises.map((n) => {
              const r = results.find(
                (r) => r.noise === n && r.interception === share0,
              );
              return (
                <td key={n} className={r && stopped(r) ? "signal" : ""}>
                  {r && (
                    <>
                      <b className="mono">{wrong(r)}</b>
                      <span>{outcome(r)}</span>
                    </>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
/** Each check as a dot, beside the mark it should land on. */
function Aim({ results }: { results: Result[] }) {
  return (
    <table className="aim">
      <caption>Line: the right answer, 25. Dot: what one check found.</caption>
      <thead>
        <tr>
          <th scope="col">Photons</th>
          <th scope="col" aria-label="Where it landed" />
          <th scope="col">Wrong in 100</th>
        </tr>
      </thead>
      <tbody>
        {results.map((r) => (
          <tr key={r.count}>
            <th scope="row" className="mono">
              {fmt(r.count)}
            </th>
            <td>
              <svg aria-hidden="true">
                <line x1="0" x2="100%" y1="50%" y2="50%" />
                <line className="goal" x1="25%" x2="25%" y1="15%" y2="85%" />
                {r.estimate !== null && (
                  <circle cx={r.estimate + "%"} cy="50%" r="5" />
                )}
              </svg>
            </td>
            <td className="mono">
              {r.estimate === null ? "—" : Math.round(r.estimate)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The question, its answer, the reason, and one picture. */
export function Findings({
  question,
  results,
}: {
  question: string;
  results: Result[];
}) {
  const { answer, why, alarm } = explain(results);
  return (
    <>
      <p className="asked">{question}</p>
      <h2 className={alarm ? "signal" : ""}>{answer}</h2>
      <p>
        <Words>{why}</Words>
      </p>
      {results.length === 1 ? (
        <One result={results[0]} />
      ) : isSweep(results) ? (
        <Grid results={results} />
      ) : (
        <Aim results={results} />
      )}
    </>
  );
}
