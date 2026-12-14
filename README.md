# Qubit

**An interactive simulator of BB84 quantum key distribution.** See how two people can share a secret key using single photons, and how they can tell when someone is listening.

![The simulator: a photon reaches Eve, who measures it with a filter she has to guess](docs/simulator.png)

**Track 03: Quantum Cryptography**

## Team

| Name | Registration number |
| --- | --- |
| Sarvesh S | 25BCE1702 |
| N Sriram | 25BCE1619 |
| Abhinandan R | 25BCE5576 |
| Pothineni Siddharth | 25BCE5478  |

## The problem

On an ordinary network, a spy can copy a message and nobody notices. Light behaves differently. A single photon cannot be copied, and measuring it the wrong way changes it.

The BB84 protocol turns this into an alarm. Alice sends Bob a key one photon at a time. If Eve, the eavesdropper, reads the photons on the way, she leaves errors that Alice and Bob can find. They then throw the key away before using it.

Qubit shows this happening, in plain words, for people with no physics background.

## How it meets the brief

| Requirement | Where to see it |
| --- | --- |
| Photon polarization states travel from Alice to Bob in rectilinear (+) and diagonal (×) bases | Simulator. Each photon is drawn as a line at its real angle: 0°, 45°, 90° or 135°. |
| An interactive Eve (eavesdropper) mode | The **EVE ON / EVE OFF** switch, and a dial for how much of the light she reads. Both work during a run. |
| A visible reveal of how intercept and resend collapses states and spikes the error rate (QBER) | The photon turns to fit Eve's filter, the beam breaks up after her, and the error rate rises from 0% to about 25%. |

## Run it

You need [Node.js](https://nodejs.org) 20.19 or later in version 20, 22.13 or later in version 22, or version 24 and above.

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

For the production version:

```bash
npm run build
npm start
```

The first run needs an internet connection to install packages and download the fonts. The simulation itself runs entirely in the browser. There are no accounts, API keys or databases.

On Windows, if PowerShell blocks `npm`, use `npm.cmd` instead.

## A two-minute tour

1. Watch the short opening, or press **Start the simulation** to skip it.
2. Press **Send photons** with Eve on. The first two photons are explained step by step under Alice, Eve and Bob. The rest stream past in about six seconds.
3. Read the result. About a quarter of the kept bits are wrong, so the key is rejected.
4. Press **Try it without Eve**. There are no errors, so the key looks safe.
5. Open **How it works** for six short lessons, or **Experiments** to test questions such as "Can Eve hide by reading only some of the light?"

In a hurry? **Skip to result** finishes a run at once.

## What is inside

**Simulator.** Send 20 to 1,000 photons, pause at any moment, or send one at a time. Switch Eve on or off during a run. Settings cover speed, channel noise, the share of bits checked, the error limit and a repeatable seed. **See every photon** lists what happened to each one.

![The result when Eve is listening: the error rate is far over the limit](docs/result.png)

**How it works.** Six lessons on real simulated photons: light, filters, matches, Eve, errors, and a final one where you predict what Bob reads.

**Experiments.** Six questions, each answered directly with one picture. They use up to 100,000 photons in a run. Every run can be exported as CSV or JSON.

![An experiment comparing how much Eve reads with how noisy the line is](docs/experiments.png)

## The protocol

1. **Prepare.** For each photon, Alice picks a random bit and a random filter (basis). Together they set the photon's angle.

   | Bit | Rectilinear (+) | Diagonal (×) |
   | --- | --- | --- |
   | 0 | 0° | 45° |
   | 1 | 90° | 135° |

2. **Intercept and resend.** If Eve is listening, she guesses a filter, measures the photon and sends Bob a new one set to what she saw.
3. **Measure.** Bob also picks a random filter. If it matches the photon's, he reads the correct bit. If not, his result is random and the photon takes a new angle (collapse).
4. **Sift.** Alice and Bob compare filters, never bits, and keep only the photons where their filters matched. That is about half.
5. **Check.** They reveal a random sample of the kept bits and count the errors. Those bits are then discarded.
6. **Decide.** If the error rate is above 11%, they abort. Otherwise the remaining bits can become a key.

### Why Eve causes 25% errors

Eve picks the wrong filter half the time. When she does, Bob's reading becomes a coin flip, so it is wrong half the time. Half of a half is one in four.

If Eve reads a fraction *p* of the photons and the channel flips a fraction *n* of Bob's readings, the expected error rate is:

```
QBER = n + p/4 − np/2
```

With no noise and Eve reading everything, this gives 25%. With neither, it gives 0%. Errors appear by chance, so a single run lands near the expected value rather than exactly on it.

### What the simulator leaves out

This is a teaching tool. Do not use its output as a real encryption key.

- It is an ideal model run on an ordinary computer, not on quantum hardware. Photons are never lost, and sources and detectors are perfect apart from the noise you add.
- Eve only uses intercept and resend. Other attacks are not modelled.
- Error correction and privacy amplification, which a real system needs before using a key, are not included.
- Alice and Bob's public conversation is assumed to be authenticated, so Eve can listen to it but not change it.

## Built with

Next.js 16, React 19, TypeScript, Tailwind CSS 4 and Zustand. The scene is drawn with the Canvas 2D API. Tests use Vitest.

```
app/          Page shell, global styles and design tokens
components/   The scene, controls, lessons, experiments and wording
engine/       The BB84 simulation, with no interface code
state/        Playback, photon timing, worker requests and export
workers/      Web Worker that keeps large runs off the main thread
tests/        Protocol, playback, worker and interface tests
docs/         Screenshots used in this file
```

The engine is separate from the interface. `simulate()` in `engine/simulate.ts` takes the settings and returns every photon with a summary. The same seed always gives the same run. Without a seed, randomness comes from the browser's Web Crypto API.

## Tests

```bash
npm test
npm run typecheck
npm run lint
```

The protocol tests check, at 10,000 photons, that:

- without Eve or noise, the error rate is exactly 0%
- with Eve reading everything, it is between 23% and 27%
- about half of the photons survive sifting

## Accessibility

Every control can be reached with the keyboard. Angles are shown as lines as well as colors, and errors are marked by more than color. If your system asks for reduced motion, the animations are replaced with still steps.
