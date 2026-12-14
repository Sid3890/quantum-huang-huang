import type { Random } from "./random";
export type Bit = 0 | 1;
export type Basis = "Z" | "X";
export interface State {
  bit: Bit;
  basis: Basis;
  angle: number;
  ket: string;
  vector: readonly [number, number];
}
const s = Math.SQRT1_2;
const states: Record<Basis, readonly [State, State]> = {
  Z: [
    { bit: 0, basis: "Z", angle: 0, ket: "|0⟩", vector: [1, 0] },
    { bit: 1, basis: "Z", angle: 90, ket: "|1⟩", vector: [0, 1] },
  ],
  X: [
    { bit: 0, basis: "X", angle: 45, ket: "|+⟩", vector: [s, s] },
    { bit: 1, basis: "X", angle: 135, ket: "|−⟩", vector: [s, -s] },
  ],
};
export const prepare = (bit: Bit, basis: Basis) => states[basis][bit];
export const randomBit = (rng: Random): Bit => (rng() < 0.5 ? 0 : 1);
export const randomBasis = (rng: Random): Basis => (rng() < 0.5 ? "Z" : "X");
export function probability(input: State, basis: Basis, outcome: Bit) {
  const [x, y] = prepare(outcome, basis).vector;
  const [a, b] = input.vector;
  return Math.round((x * a + y * b) ** 2 * 1e14) / 1e14;
}
export function measure(input: State, basis: Basis, rng: Random) {
  return prepare(rng() < probability(input, basis, 0) ? 0 : 1, basis);
}
export function intercept(input: State, chance: number, rng: Random) {
  if (rng() >= chance) return null;
  const collapsed = measure(input, randomBasis(rng), rng);
  return prepare(collapsed.bit, collapsed.basis);
}
export const applyNoise = (bit: Bit, chance: number, rng: Random): Bit =>
  rng() < chance ? (bit === 0 ? 1 : 0) : bit;
