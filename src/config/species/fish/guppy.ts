// Fancy guppy: species data and the guppy designer (caudal fin shape + colour pattern + colour).
// Variant ids look like "delta-solid-red" or "lyre-cobra-blue".
import type { LookCodec, SpeciesDef } from "../types";
import { pickOne, pickWeighted } from "../util";

export type GuppyTail = "delta" | "fan" | "veil" | "doublesword" | "round" | "lyre";
export type GuppyPattern = "solid" | "cobra" | "grass" | "mosaic" | "tuxedo" | "halfblack";
export type GuppyColor = "red" | "blue" | "yellow" | "green" | "purple" | "black" | "orange" | "multi";

export const GUPPY_TAILS: { id: GuppyTail; name: string; note: string }[] = [
  { id: "delta", name: "Delta", note: "Broad triangular tail" },
  { id: "fan", name: "Fan", note: "Wide, fan-shaped tail" },
  { id: "veil", name: "Veil", note: "Long, flowing tail" },
  { id: "doublesword", name: "Double Sword", note: "Two elongated tail extensions" },
  { id: "round", name: "Round", note: "Rounded, circular tail" },
  { id: "lyre", name: "Lyre", note: "Two curved extensions like a lyre" },
];
export const GUPPY_PATTERNS: { id: GuppyPattern; name: string; note: string; seeded: boolean }[] = [
  { id: "solid", name: "Solid", note: "Predominantly one color", seeded: false },
  { id: "cobra", name: "Cobra", note: "Reticulated, snakeskin-like chain markings, unique to each fish", seeded: true },
  { id: "grass", name: "Grass", note: "Small, fine spots on the tail, unique to each fish", seeded: true },
  { id: "mosaic", name: "Mosaic", note: "Large irregular patches and markings, unique to each fish", seeded: true },
  { id: "tuxedo", name: "Tuxedo", note: "Dark coloration covering much of the rear body", seeded: false },
  { id: "halfblack", name: "Half-black", note: "Dark rear half contrasting with the front", seeded: false },
];
export interface GuppyColorDef {
  id: GuppyColor;
  name: string;
  /** fin color near the body */
  hex: number;
  /** fin color toward the edge */
  edge: number;
  /** short name used in the fish's title */
  short?: string;
  /** colors drawn in the swatch */
  swatch?: number[];
}
export const GUPPY_COLORS: GuppyColorDef[] = [
  { id: "red", name: "Red", hex: 0xe0301f, edge: 0xff8a4a },
  { id: "blue", name: "Blue", hex: 0x2a5fd8, edge: 0x7ab8ff },
  { id: "yellow", name: "Yellow / Gold", short: "Gold", hex: 0xf2b822, edge: 0xfff0a0 },
  { id: "green", name: "Green", hex: 0x2fa860, edge: 0x9be8a0 },
  { id: "purple", name: "Purple", hex: 0x7a3cc0, edge: 0xc59cf0 },
  { id: "black", name: "Black", hex: 0x1c1c24, edge: 0x5a5a6c },
  { id: "orange", name: "Orange", hex: 0xf27a1e, edge: 0xffc080 },
  { id: "multi", name: "Multicolored", short: "Multicolor", hex: 0xe0409a, edge: 0x2ab0e8, swatch: [0xe0409a, 0xff9a2a, 0x2ab0e8] },
];

export interface GuppyLook {
  tail: GuppyTail;
  pattern: GuppyPattern;
  color: GuppyColor;
}
export const guppyVariant = (l: GuppyLook) => `${l.tail}-${l.pattern}-${l.color}`;

/** Parse a guppy variant id (unknown or old ids, like the pre-designer "sunset", fall back to a Red Delta). */
export function parseGuppy(variant: string | undefined): GuppyLook {
  const [t, p, c] = (variant ?? "").split("-");
  return {
    tail: GUPPY_TAILS.some((x) => x.id === t) ? (t as GuppyTail) : "delta",
    pattern: GUPPY_PATTERNS.some((x) => x.id === p) ? (p as GuppyPattern) : "solid",
    color: GUPPY_COLORS.some((x) => x.id === c) ? (c as GuppyColor) : "red",
  };
}

/** A random guppy look for the store (rarer patterns turn up less often). */
export function randomGuppyVariant(): string {
  const tail = pickOne(GUPPY_TAILS).id;
  const pattern = pickWeighted<GuppyPattern>([["solid", 35], ["tuxedo", 15], ["halfblack", 15], ["grass", 15], ["cobra", 12], ["mosaic", 8]]);
  const color = pickOne(GUPPY_COLORS).id;
  return guppyVariant({ tail, pattern, color });
}

const guppyLook: LookCodec = {
  normalize: (v) => guppyVariant(parseGuppy(v)),
  name(variant) {
    const g = parseGuppy(variant);
    const tail = GUPPY_TAILS.find((x) => x.id === g.tail)!.name;
    const cd = GUPPY_COLORS.find((x) => x.id === g.color)!;
    const col = cd.short ?? cd.name;
    return g.pattern === "solid" ? `${col} ${tail}` : `${col} ${GUPPY_PATTERNS.find((x) => x.id === g.pattern)!.name} ${tail}`;
  },
  random: randomGuppyVariant,
  facts(variant) {
    const l = parseGuppy(variant);
    const t = GUPPY_TAILS.find((x) => x.id === l.tail)!;
    const p = GUPPY_PATTERNS.find((x) => x.id === l.pattern)!;
    return [`${t.name} tail: ${t.note}`, `${p.name}: ${p.note}`];
  },
  extra(variant) {
    const g = parseGuppy(variant);
    let p = 0;
    if (g.pattern === "cobra" || g.pattern === "mosaic") p += 150;
    if (g.tail === "doublesword" || g.tail === "lyre") p += 100;
    if (g.color === "multi") p += 100;
    return p;
  },
};

export const guppy: SpeciesDef = {
  id: "guppy",
  kind: "fish",
  curiosity: 1.2,
  scientific: "Poecilia reticulata",
  name: "Fancy Guppy",
  price: 600,
  blurb: "Tiny & zippy with a big painted tail.",
  speed: 1.05,
  turn: 3.2,
  size: 0.62,
  bioload: 0.6,
  hungerRate: 0.33,
  tempMin: 22,
  tempMax: 28,
  depth: [0.35, 0.9],
  schooling: false,
  lore: "Playful and zippy: darts about and chases other guppies. Nervous around bettas.",
  needs: "Plants for cover, and a betta-free tank.",
  variants: [{ id: "delta-solid-red", name: "Red Delta" }],
  look: guppyLook,
  stock: [2, 5],
  finBeat: 8,
  habitat({ plants, count }) {
    let need = 1, note: string | null = null;
    if (plants < 1) { need -= 0.3; note = "Wants plants for cover"; }
    if (count.betta > 0) { need -= 0.35; note = "Nervous: a betta keeps chasing it"; }
    return { need, note };
  },
};
