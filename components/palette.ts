type Rgb = [number, number, number];
export interface Inks {
  bg: string;
  alice: string;
  bob: string;
  eve: string;
  dust: string;
  /** Light at 0, 45, 90 and 135 degrees. */
  angles: Rgb[];
}
function parse(value: string): Rgb | null {
  const hex = /^#([0-9a-f]{6})$/i.exec(value.trim())?.[1];
  if (!hex) return null;
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
}

/**
 * The colors a canvas needs, or null while any is missing. A canvas silently
 * keeps its last color when given an empty one, so nothing may draw before this.
 */
export function readInks(el: Element): Inks | null {
  const css = getComputedStyle(el);
  const get = (name: string) => css.getPropertyValue("--" + name).trim();
  const plain = ["surface", "alice", "bob", "signal", "text"].map(get);
  const angles = [0, 45, 90, 135].map((a) => parse(get("angle-" + a)));
  if (!plain.every(parse) || !angles.every((a) => a !== null)) return null;
  const [bg, alice, bob, eve, dust] = plain;
  return { bg, alice, bob, eve, dust, angles };
}

/** The same colors with the light turned neutral by this much, 0 to 1. */
export function plainLight(inks: Inks, by: number): Inks {
  const gray = parse(inks.alice);
  if (by < 0.01 || !gray) return inks;
  return {
    ...inks,
    angles: inks.angles.map((c) =>
      c.map((v, i) => v + (gray[i] - v) * by),
    ) as Rgb[],
  };
}

const place = (angle: number) => {
  const turn = (((angle % 180) + 180) % 180) / 45,
    from = Math.floor(turn) % 4;
  return { from, to: (from + 1) % 4, mix: turn - Math.floor(turn) };
};
/** The color of light at any angle, blending between the four. */
export function lightColor(inks: Inks, angle: number) {
  const { from, to, mix } = place(angle);
  const [r, g, b] = inks.angles[from].map((v, i) =>
    Math.round(v + (inks.angles[to][i] - v) * mix),
  );
  return `rgb(${r} ${g} ${b})`;
}
/** The same color for page elements. */
export function lightCss(angle: number) {
  const { from, to, mix } = place(angle);
  return `color-mix(in srgb, var(--angle-${to * 45}) ${Math.round(mix * 100)}%, var(--angle-${from * 45}))`;
}
