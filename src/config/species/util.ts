// Small helpers shared by the species files.

/** Pick one of `items` by weight. */
export const pickWeighted = <T,>(items: [T, number][]): T => {
  let r = Math.random() * items.reduce((s, [, w]) => s + w, 0);
  for (const [v, w] of items) if ((r -= w) <= 0) return v;
  return items[items.length - 1][0];
};

/** A random element of a list. */
export const pickOne = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** A fresh random pattern seed for a new fish (1..999999). */
export const randomSeed = () => 1 + Math.floor(Math.random() * 999999);

/** Overall fish scale: smaller than before so tanks feel roomier. */
export const BASE_FISH_SCALE = 0.85;
/** Each fish's own size, from its seed: 0.85×–1.15× of its species size (same seed, same size). */
export function sizeFromSeed(seed: number): number {
  const h = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return 0.85 + (h - Math.floor(h)) * 0.3;
}
