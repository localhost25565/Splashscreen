// Betta: species data and the betta designer (tail type + colour pattern + colour).
// Variant ids look like "crowntail-koi" or "halfmoon-butterfly-blue-white".
import type { LookCodec, SpeciesDef } from "../types";
import { pickOne, pickWeighted } from "../util";

export type BettaTail = "halfmoon" | "crowntail" | "plakat" | "veiltail" | "delta";
export type BettaPattern = "solid" | "marble" | "butterfly" | "koi";
export type BettaColor =
  | "red" | "wine" | "copper"
  | "blue" | "steel" | "turquoise" | "green"
  | "black" | "white" | "pink"
  | "mustard" | "yellow" | "orange" | "purple" | "lavender"
  | "rose" | "mustardgas"
  // Marble color combinations
  | "bluewhite" | "redblack" | "panda" | "iridescent";

export const BETTA_TAILS: { id: BettaTail; name: string; note: string }[] = [
  { id: "halfmoon", name: "Halfmoon", note: "180° spread" },
  { id: "crowntail", name: "Crowntail", note: "Fringed rays" },
  { id: "plakat", name: "Plakat", note: "Short-finned" },
  { id: "veiltail", name: "Veiltail", note: "Long & flowing" },
  { id: "delta", name: "Delta", note: "Broad fan" },
];
export const BETTA_PATTERNS: { id: BettaPattern; name: string; note: string; colored: boolean }[] = [
  { id: "solid", name: "Solid", note: "One color on body and fins", colored: true },
  { id: "marble", name: "Marble", note: "Irregular splotches, unique to each fish", colored: true },
  { id: "butterfly", name: "Butterfly", note: "Contrasting band on the outer fins, unique to each fish", colored: true },
  { id: "koi", name: "Koi", note: "Orange, black & white patches, unique to each fish", colored: false },
];
export interface BettaColorDef {
  id: BettaColor;
  name: string;
  hex: number;
  group: string;
  /** iridescent sheen color that shimmers along the back */
  sheen?: number;
  /** also offered for the Butterfly pattern (the full list is for Solid only) */
  butterfly?: boolean;
  /** only offered for Butterfly (not part of the Solid list) */
  butterflyOnly?: boolean;
  /** a Marble color combination: base color plus layered patches */
  marble?: MarbleMix;
  /** group heading in the Butterfly picker */
  bfGroup?: string;
  /** inner fin color when it differs from the body (two-tone Butterfly) */
  finHex?: number;
  /** short name used in the fish's title, e.g. "Panda" → "Panda Marble Halfmoon" */
  short?: string;
  /** colors drawn in the swatch (split diagonally) */
  swatch?: number[];
}

/** One layer of Marble patches: noise above `lo`..`hi` blends toward `hex`. */
export interface MarbleLayer {
  hex: number;
  freq: number;
  lo: number;
  hi: number;
  /** which noise field (layers with the same field nest inside each other) */
  field: number;
  /** extra coverage on the fins */
  finBias?: number;
}
export interface MarbleMix {
  base: number;
  layers: MarbleLayer[];
  sheen?: number;
}
export const BETTA_COLORS: BettaColorDef[] = [
  { id: "red", name: "Bright Red", hex: 0xd01e2a, group: "Reds", butterfly: true, bfGroup: "Classic" },
  { id: "wine", name: "Wine Red", hex: 0x6e1424, group: "Reds" },
  { id: "copper", name: "Copper", hex: 0xb4562a, group: "Reds", sheen: 0xf0b25a },
  { id: "blue", name: "Royal Blue", hex: 0x2a55d0, group: "Blues & greens", butterfly: true, bfGroup: "Classic" },
  { id: "steel", name: "Steel Blue", hex: 0x5a80aa, group: "Blues & greens", sheen: 0xcfe2f2, butterfly: true, bfGroup: "Classic" },
  { id: "turquoise", name: "Turquoise", hex: 0x1fa8a8, group: "Blues & greens", sheen: 0x8ff0d8, butterfly: true, bfGroup: "Fancy" },
  { id: "green", name: "Green", hex: 0x2c8c5e, group: "Blues & greens", sheen: 0x6fd6c8 },
  { id: "black", name: "Black (Melano)", hex: 0x16161c, group: "Neutrals & lights", butterfly: true, bfGroup: "Classic" },
  { id: "white", name: "Opaque White", hex: 0xf2f1ec, group: "Neutrals & lights" },
  { id: "pink", name: "Pastel", hex: 0xf4b6cf, group: "Neutrals & lights" },
  { id: "mustard", name: "Mustard", hex: 0xc99a1e, group: "Warm & rare" },
  { id: "yellow", name: "Super Yellow", hex: 0xf3d23a, group: "Warm & rare" },
  { id: "orange", name: "Orange", hex: 0xf0741e, group: "Warm & rare", butterfly: true, bfGroup: "Fancy" },
  { id: "purple", name: "Purple", hex: 0x7a3cae, group: "Warm & rare", butterfly: true, bfGroup: "Fancy" },
  { id: "lavender", name: "Lavender", hex: 0xb39be0, group: "Warm & rare" },
  // brighter pink so it stands out against the Butterfly's white band
  { id: "rose", name: "Pink", hex: 0xff6fb5, group: "", butterfly: true, butterflyOnly: true, bfGroup: "Fancy" },
  // two-tone: blue body with mustard inner fins
  { id: "mustardgas", name: "Mustard Gas", hex: 0x2a4f9a, finHex: 0xd9a21e, group: "", butterfly: true, butterflyOnly: true, bfGroup: "Fancy", swatch: [0x2a4f9a, 0xd9a21e] },

  // ---- Marble combinations (patches are random per fish)
  {
    id: "bluewhite", name: "Blue & White", short: "Blue", hex: 0x1d3a7a, group: "", swatch: [0xf0f3f9, 0x86a6e0, 0x1d3a7a],
    // pale blue halos around deep blue cores, like a marble that is still coloring in
    marble: { base: 0xf0f3f9, layers: [{ hex: 0x86a6e0, freq: 6.5, lo: 0.36, hi: 0.5, field: 0 }, { hex: 0x1d3a7a, freq: 6.5, lo: 0.52, hi: 0.66, field: 0 }] },
  },
  {
    id: "redblack", name: "Red, White & Black", short: "Red", hex: 0xc41e2a, group: "", swatch: [0xf6efe8, 0xc41e2a, 0x16161c],
    marble: { base: 0xf6efe8, layers: [{ hex: 0xc41e2a, freq: 5.5, lo: 0.42, hi: 0.56, field: 0, finBias: 0.06 }, { hex: 0x16161c, freq: 7, lo: 0.62, hi: 0.71, field: 1 }] },
  },
  {
    id: "panda", name: "Black & White (Panda)", short: "Panda", hex: 0x18181e, group: "", swatch: [0xf2f1ec, 0x18181e],
    marble: { base: 0xf2f1ec, layers: [{ hex: 0x18181e, freq: 6, lo: 0.45, hi: 0.55, field: 0, finBias: 0.1 }] },
  },
  {
    id: "iridescent", name: "Iridescent Mix", short: "Iridescent", hex: 0x1f9aa0, group: "", swatch: [0x1f9aa0, 0x2c8c5e, 0xb4562a],
    marble: { base: 0x1f9aa0, sheen: 0x9ff0e0, layers: [{ hex: 0x2c8c5e, freq: 5.5, lo: 0.4, hi: 0.55, field: 0 }, { hex: 0xb4562a, freq: 7, lo: 0.6, hi: 0.7, field: 1 }] },
  },
];

/** Colors offered for a pattern: Solid gets the 15 lines, Butterfly 4, Marble its combinations. */
export function colorsFor(pattern: BettaPattern): BettaColorDef[] {
  if (pattern === "marble") return BETTA_COLORS.filter((c) => c.marble);
  if (pattern === "butterfly") return BETTA_COLORS.filter((c) => c.butterfly);
  if (pattern === "solid") return BETTA_COLORS.filter((c) => !c.butterflyOnly && !c.marble);
  return [];
}

/** Butterfly outer fin band */
export type BettaBand = "white" | "clear" | "yellow";
export const BETTA_BANDS: { id: BettaBand; name: string; hex: number; note: string }[] = [
  { id: "white", name: "White", hex: 0xf8f6f2, note: "Clean white edge" },
  { id: "clear", name: "Clear", hex: 0xdfeef2, note: "See-through edge" },
  { id: "yellow", name: "Pale Yellow", hex: 0xf4e49c, note: "Soft yellow edge" },
];

export interface BettaLook {
  tail: BettaTail;
  pattern: BettaPattern;
  color: BettaColor;
  /** Butterfly only */
  band?: BettaBand;
}

export function bettaVariant(l: BettaLook) {
  const colored = BETTA_PATTERNS.find((p) => p.id === l.pattern)!.colored;
  if (l.pattern === "butterfly") return `${l.tail}-butterfly-${l.color}-${l.band ?? "white"}`;
  return colored ? `${l.tail}-${l.pattern}-${l.color}` : `${l.tail}-${l.pattern}`;
}

/** Parse a betta variant id (unknown or old ids fall back to a sensible look). */
export function parseBetta(variant: string | undefined): BettaLook {
  if (variant === "blossom") return { tail: "halfmoon", pattern: "solid", color: "pink" }; // pre-designer saves
  const [t, p, c, bd] = (variant ?? "").split("-");
  const pattern = BETTA_PATTERNS.some((x) => x.id === p) ? (p as BettaPattern) : "solid";
  // each pattern has its own colors; an unknown or mismatched color falls back to the first
  const offered = colorsFor(pattern);
  const col = offered.find((x) => x.id === c) ?? offered[0];
  return {
    tail: BETTA_TAILS.some((x) => x.id === t) ? (t as BettaTail) : "halfmoon",
    pattern,
    color: col ? col.id : "red",
    ...(pattern === "butterfly" ? { band: BETTA_BANDS.some((x) => x.id === bd) ? (bd as BettaBand) : "white" } : {}),
  };
}

/** A random betta look for the store (rarer patterns turn up less often). */
export function randomBettaVariant(): string {
  const tail = pickOne(BETTA_TAILS).id;
  const pattern = pickWeighted<BettaPattern>([["solid", 40], ["butterfly", 25], ["marble", 20], ["koi", 15]]);
  const colors = colorsFor(pattern);
  const color = (colors.length ? pickOne(colors).id : "red") as BettaColor;
  const band = pickWeighted<BettaBand>([["white", 50], ["yellow", 25], ["clear", 25]]);
  return bettaVariant({ tail, pattern, color, band });
}

const bettaLook: LookCodec = {
  normalize: (v) => bettaVariant(parseBetta(v)),
  name(variant) {
    const l = parseBetta(variant);
    const tail = BETTA_TAILS.find((x) => x.id === l.tail)!.name;
    const pat = BETTA_PATTERNS.find((x) => x.id === l.pattern)!;
    const cd = BETTA_COLORS.find((x) => x.id === l.color)!;
    const col = cd.short ?? cd.name.replace(/ \(.*\)/, "");
    if (l.pattern === "solid") return `${col} ${tail}`;
    // e.g. "Black/Clear Butterfly Halfmoon": body color / band
    if (l.pattern === "butterfly") return `${col}/${BETTA_BANDS.find((b) => b.id === (l.band ?? "white"))!.name} Butterfly ${tail}`;
    if (pat.colored) return `${col} ${pat.name} ${tail}`;
    return `${pat.name} ${tail}`;
  },
  random: randomBettaVariant,
  facts(variant) {
    const l = parseBetta(variant);
    const t = BETTA_TAILS.find((x) => x.id === l.tail)!;
    const p = BETTA_PATTERNS.find((x) => x.id === l.pattern)!;
    return [`${t.name}: ${t.note}`, `${p.name}: ${p.note}`];
  },
  extra(variant) {
    const l = parseBetta(variant);
    let p = 0;
    if (l.pattern === "koi") p += 300;
    if (l.pattern === "marble") p += 200;
    if (l.tail === "crowntail") p += 200;
    if (l.band === "clear") p += 200;
    if (l.color === "mustardgas") p += 200;
    return p;
  },
};

export const betta: SpeciesDef = {
  id: "betta",
  kind: "fish",
  curiosity: 0.6,
  scientific: "Betta splendens",
  name: "Betta",
  price: 1200,
  blurb: "Flowing fins, slow & dramatic. Likes it warm.",
  speed: 0.55,
  turn: 1.6,
  size: 0.9,
  bioload: 1,
  hungerRate: 0.28,
  tempMin: 24,
  tempMax: 29,
  depth: [0.45, 0.95],
  schooling: false,
  predator: { chance: 0.06, shrimp: "baby" }, // a betta takes the odd baby shrimp (small ones are what it chases)
  lore: "Territorial loner. Flares and chases other bettas (and long-finned guppies), and swims up to gulp air. Nips tank mates and may take a baby shrimp.",
  needs: "Plants to hide in, no other betta, and no small shrimp or nervous fish for tank mates.",
  variants: [{ id: "halfmoon-solid-red", name: "Red Halfmoon" }],
  look: bettaLook,
  stock: [2, 4],
  habitat({ plants, count }) {
    let need = 1, note: string | null = null;
    if (plants < 1) { need -= 0.4; note = "Wants plants to hide in"; }
    if (count.betta > 1) { need -= 0.4; note = "Stressed: another betta shares the tank"; }
    return { need, note };
  },
};
