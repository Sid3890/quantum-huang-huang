import type { Photon } from "./simulate";
export type Viewer = "Observer" | "Alice" | "Bob" | "Eve";
export function access(r: Photon, view: Viewer, stage: number, sent: number) {
  const observer = view === "Observer",
    done = r.id <= sent;
  const bases = stage >= 5,
    publicBit = stage >= 6 && r.sampled;
  const ownA = observer || view === "Alice",
    ownB = observer || view === "Bob";
  return {
    aliceBit: (stage >= 1 && ownA) || publicBit,
    aliceBasis: (stage >= 2 && ownA) || bases,
    aliceState: (stage >= 3 && ownA) || publicBit,
    eve: done && (observer || view === "Eve"),
    bobBasis: (done && ownB) || bases,
    bobBit: (done && ownB) || publicBit,
    match: bases,
    sample: stage >= 6,
    error: (observer && done) || publicBit,
    remaining: stage >= 7,
  };
}
