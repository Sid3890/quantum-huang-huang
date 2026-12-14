import type { Photon, Run } from "@/engine/simulate";
import { verdict } from "./common";
import { frameAt, isSlow } from "@/state/timeline";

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
    : `Eve guessed the ${filter[p.eve!.basis]} filter. That was wrong, so the light has a new angle.`;
}
export const story = (p: Photon) =>
  `Alice sent a ${p.alice.bit} through her ${filter[p.alice.basis]} filter. ` +
  (p.eve ? eveGuess(p) + " " : "") +
  ending(p);

export function caption(
  run: Run | null,
  sent: number,
  elapsed: number,
  stepping: boolean,
  paused: boolean,
) {
  if (!run) return "Press Send photons. Try it with Eve on, then with Eve off.";
  const p = run.photons[sent];
  if (!p) return verdict(run.summary);
  if (paused && !elapsed && sent)
    return `Photon ${sent}. ${story(run.photons[sent - 1])}`;
  if (!isSlow(sent, stepping))
    return "Now the rest, faster. Watch the error rate below.";
  const { phase } = frameAt(p, elapsed);
  const says = {
    out: `Alice sends a ${p.alice.bit} through her ${filter[p.alice.basis]} filter. That sets the angle of the light.`,
    eve: p.eve ? eveGuess(p) : "",
    resend: "Eve sends Bob a replacement photon.",
    bob: ending(p),
    read: ending(p),
  }[phase];
  return `Photon ${sent + 1}. ${says}`;
}
