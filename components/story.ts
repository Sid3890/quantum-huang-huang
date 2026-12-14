import type { Photon, Run } from "@/engine/simulate";
import { verdict } from "./common";
import type { Phase } from "@/state/timeline";
import type { Name } from "./Scene";

export const filter = { Z: "+", X: "×" };

/** What happened when the photon reached Bob, in one or two sentences. */
export function ending(p: Photon) {
  if (!p.match)
    return `Bob used the ${filter[p.bob.basis]} filter, but Alice used ${filter[p.alice.basis]}. They throw this one away.`;
  if (!p.error)
    return `Bob used the same filter as Alice and read ${p.readout}. They keep it.`;
  const cause =
    p.bob.bit !== p.readout
      ? "Noise flipped it."
      : "Eve’s wrong guess caused that.";
  return `Bob used the right filter but read ${p.readout}. Alice sent ${p.alice.bit}. ${cause}`;
}
function eveGuess(p: Photon) {
  return p.eve!.basis === p.alice.basis
    ? `Eve guessed the ${filter[p.eve!.basis]} filter. She got lucky, so the light is unchanged.`
    : `Eve guessed the ${filter[p.eve!.basis]} filter. That was wrong, so the light changes (collapse) to ${p.eve!.angle}°.`;
}
export const story = (p: Photon) =>
  `Alice sent a ${p.alice.bit} through her ${filter[p.alice.basis]} filter. ` +
  (p.eve ? eveGuess(p) + " " : "") +
  ending(p);

export interface Notes {
  /** Short lines under each person. They build up and stay. */
  lines: Partial<Record<Name, string[]>>;
  /** Who to look at now. Nobody once the photon is finished. */
  who?: Name;
  /** What is happening on the way to the next person. */
  passing?: string;
  ending?: string;
  alarm?: boolean;
}
/** What happened to a photon so far, told under the people it happened to. */
export function notes(p: Photon, phase: Phase, settled: boolean): Notes {
  const lines: Notes["lines"] = {
    Alice: [
      `Sends a ${p.alice.bit}`,
      `Her ${filter[p.alice.basis]} filter sets it to ${p.alice.angle}°`,
    ],
  };
  if (phase === "out") return { lines, who: "Alice" };
  if (p.eve) {
    const lucky = p.eve.basis === p.alice.basis;
    lines.Eve = [`Guesses the ${filter[p.eve.basis]} filter`];
    if (phase !== "eve" || settled)
      lines.Eve.push(
        lucky
          ? `Lucky. It stays at ${p.eve.angle}°`
          : `Wrong. It turns to ${p.eve.angle}°`,
      );
    if (phase === "eve") return { lines, who: "Eve" };
    if (phase === "resend")
      return {
        lines,
        who: "Eve",
        passing: "Eve sends Bob a new photon (intercept and resend).",
      };
  }
  lines.Bob = [`Uses the ${filter[p.bob.basis]} filter`];
  if (phase === "bob") return { lines, who: "Bob" };
  lines.Bob.push(`Reads a ${p.readout}`);
  if (!p.match) return { lines, ending: "Different filters. Thrown away." };
  if (!p.error) return { lines, ending: "Same filter. Kept." };
  return {
    lines,
    alarm: true,
    ending:
      "Same filter, so it is kept. But the bit is wrong: " +
      (p.bob.bit !== p.readout
        ? "noise flipped it."
        : "Eve changed the light."),
  };
}

/** The line above the controls when no single photon is being explained. */
export function caption(run: Run | null, sent: number) {
  if (!run) return "Press Send photons. Try it with Eve on, then with Eve off.";
  return run.photons[sent]
    ? "Now the rest, faster. Watch the error rate."
    : verdict(run.summary);
}
