export const qber = (errors: number, count: number) =>
  count ? (100 * errors) / count : null;
export const expected = (p: number, n: number) =>
  100 * (n + p / 4 - (n * p) / 2);
export function wilson(errors: number, count: number) {
  if (!count) return null;
  const z = 1.95996398454,
    p = errors / count,
    z2 = z * z;
  const center = p + z2 / (2 * count);
  const radius = z * Math.sqrt((p * (1 - p) + z2 / (4 * count)) / count);
  return [
    Math.max(0, (100 * (center - radius)) / (1 + z2 / count)),
    Math.min(100, (100 * (center + radius)) / (1 + z2 / count)),
  ];
}
