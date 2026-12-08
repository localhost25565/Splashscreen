// Global tuning constants, species data and the shop catalog.

/** Inner water volume of the tank (world units). Centered on x/z, floor at y = 0. */
export const TANK = {
  w: 8,
  h: 5,
  d: 4.2,
  sand: 0.35, // substrate height at the middle
  margin: 0.35, // how close fish may get to the glass
};

export const MAX_FISH = 24;
export const MAX_ITEMS = 16; // plants + decor (gear is separate)
export const CHECKIN_SECONDS = 120; // parents check the tank this often

export type SpeciesId = "betta" | "guppy" | "tetra" | "goldfish";

/** The species' one fixed look. Shape & colors live in src/models/fish/<species>.ts */
export interface Variant {
  id: string;
  name: string;
}

export interface SpeciesDef {
  id: SpeciesId;
  name: string;
  /** scientific (Latin) name */
  scientific: string;
  price: number; // cents
  blurb: string;
  speed: number; // cruising speed (units / s)
  turn: number; // steering responsiveness
  size: number; // model scale
  bioload: number; // how much "population" this fish counts as
  hungerRate: number; // hunger points lost per second
  tempMin: number;
  tempMax: number;
  depth: [number, number]; // preferred swim band, 0 = floor, 1 = surface
  schooling: boolean;
  variants: Variant[];
}

export const SPECIES: Record<SpeciesId, SpeciesDef> = {
  betta: {
    id: "betta",
    scientific: "Betta splendens",
    name: "Betta",
    price: 1200,
    blurb: "Flowing fins, slow & dramatic. Likes it warm.",
    speed: 0.55,
    turn: 1.6,
    size: 1.0,
    bioload: 1,
    hungerRate: 0.28,
    tempMin: 24,
    tempMax: 29,
    depth: [0.45, 0.95],
    schooling: false,
    variants: [
      { id: "halfmoon-solid-red", name: "Red Halfmoon" },
    ],
  },
  guppy: {
    id: "guppy",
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
    variants: [
      { id: "delta-solid-red", name: "Red Delta" },
    ],
  },
  tetra: {
    id: "tetra",
    scientific: "Paracheirodon innesi",
    name: "Neon Tetra",
    price: 400,
    blurb: "Glowing stripe. Loves to school with friends!",
    speed: 1.2,
    turn: 3.8,
    size: 0.56,
    bioload: 0.4,
    hungerRate: 0.3,
    tempMin: 21,
    tempMax: 27,
    depth: [0.25, 0.75],
    schooling: true,
    variants: [
      { id: "neon", name: "Neon" },
    ],
  },
  goldfish: {
    id: "goldfish",
    scientific: "Carassius auratus",
    name: "Fancy Goldfish",
    price: 1500,
    blurb: "Round & wobbly. Prefers cooler water and eats a lot.",
    speed: 0.5,
    turn: 1.4,
    size: 1.05,
    bioload: 2,
    hungerRate: 0.4,
    tempMin: 18,
    tempMax: 24,
    depth: [0.15, 0.7],
    schooling: false,
    variants: [
      { id: "classic", name: "Orange Fantail" },
    ],
  },
};

// ------------------------------------------------------------------ betta designer
// A betta is described by tail type + color pattern (+ color for solid & butterfly).
// Variant ids look like "crowntail-koi" or "halfmoon-butterfly-blue".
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

/** Normalize a saved variant id for a species. */
export function normalizeVariant(species: SpeciesId, variant: string | undefined) {
  if (species === "betta") return bettaVariant(parseBetta(variant));
  if (species === "guppy") return guppyVariant(parseGuppy(variant));
  return SPECIES[species].variants[0].id;
}

/** Display name of a fish look, e.g. "Blue Butterfly Delta" or "Neon". */
export function variantName(species: SpeciesId, variant: string | undefined) {
  if (species === "guppy") {
    const g = parseGuppy(variant);
    const tail = GUPPY_TAILS.find((x) => x.id === g.tail)!.name;
    const cd = GUPPY_COLORS.find((x) => x.id === g.color)!;
    const col = cd.short ?? cd.name;
    return g.pattern === "solid" ? `${col} ${tail}` : `${col} ${GUPPY_PATTERNS.find((x) => x.id === g.pattern)!.name} ${tail}`;
  }
  if (species !== "betta") return SPECIES[species].variants[0].name;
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
}

// ------------------------------------------------------------------ guppy designer
// A guppy is described by caudal (tail) fin shape + color pattern + color.
// Variant ids look like "delta-solid-red" or "lyre-cobra-blue".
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

/** Species whose looks are designed (tail × pattern × color) rather than one fixed look. */
export const hasLooks = (species: SpeciesId) => species === "betta" || species === "guppy";

/** A fresh random pattern seed for a new fish (1..999999). */
export const randomSeed = () => 1 + Math.floor(Math.random() * 999999);

// ------------------------------------------------------------------ pet store
/** How the store's fish tanks are stocked. Times are real minutes. */
export const STORE = {
  /** tanks get a fresh batch of fish this often */
  restockMinutes: 8,
  /** chance a tank is out of stock after a delivery… */
  outOfStockChance: 0.2,
  /** …and how soon an empty / sold-out tank gets its next delivery */
  emptyRestockMinutes: 3,
  /** fish per tank [min, max] */
  stock: { betta: [2, 4], guppy: [2, 5], tetra: [3, 6], goldfish: [1, 3] } as Record<SpeciesId, [number, number]>,
};

const pickWeighted = <T,>(items: [T, number][]): T => {
  let r = Math.random() * items.reduce((s, [, w]) => s + w, 0);
  for (const [v, w] of items) if ((r -= w) <= 0) return v;
  return items[items.length - 1][0];
};

/** A random betta look for the store (rarer patterns turn up less often). */
export function randomBettaVariant(): string {
  const tail = BETTA_TAILS[Math.floor(Math.random() * BETTA_TAILS.length)].id;
  const pattern = pickWeighted<BettaPattern>([["solid", 40], ["butterfly", 25], ["marble", 20], ["koi", 15]]);
  const colors = colorsFor(pattern);
  const color = (colors.length ? colors[Math.floor(Math.random() * colors.length)].id : "red") as BettaColor;
  const band = pickWeighted<BettaBand>([["white", 50], ["yellow", 25], ["clear", 25]]);
  return bettaVariant({ tail, pattern, color, band });
}

/** A random guppy look for the store (rarer patterns turn up less often). */
export function randomGuppyVariant(): string {
  const tail = GUPPY_TAILS[Math.floor(Math.random() * GUPPY_TAILS.length)].id;
  const pattern = pickWeighted<GuppyPattern>([["solid", 35], ["tuxedo", 15], ["halfblack", 15], ["grass", 15], ["cobra", 12], ["mosaic", 8]]);
  const color = GUPPY_COLORS[Math.floor(Math.random() * GUPPY_COLORS.length)].id;
  return guppyVariant({ tail, pattern, color });
}

/** A random look for a species (designed species roll tail / pattern / color; others have one look). */
export function randomVariant(species: SpeciesId): string {
  if (species === "betta") return randomBettaVariant();
  if (species === "guppy") return randomGuppyVariant();
  return SPECIES[species].variants[0].id;
}

/** A few facts about one fish's look for the store card. */
export function lookFacts(species: SpeciesId, variant: string): string[] {
  if (species === "betta") {
    const l = parseBetta(variant);
    const t = BETTA_TAILS.find((x) => x.id === l.tail)!;
    const p = BETTA_PATTERNS.find((x) => x.id === l.pattern)!;
    return [`${t.name}: ${t.note}`, `${p.name}: ${p.note}`];
  }
  if (species === "guppy") {
    const l = parseGuppy(variant);
    const t = GUPPY_TAILS.find((x) => x.id === l.tail)!;
    const p = GUPPY_PATTERNS.find((x) => x.id === l.pattern)!;
    return [`${t.name} tail: ${t.note}`, `${p.name}: ${p.note}`];
  }
  return [SPECIES[species].blurb];
}

/** Store price of one fish: species price plus a little extra for rare looks. */
export function stockPrice(species: SpeciesId, variant: string) {
  let p = SPECIES[species].price;
  if (species === "guppy") {
    const g = parseGuppy(variant);
    if (g.pattern === "cobra" || g.pattern === "mosaic") p += 150;
    if (g.tail === "doublesword" || g.tail === "lyre") p += 100;
    if (g.color === "multi") p += 100;
    return p;
  }
  if (species !== "betta") return p;
  const l = parseBetta(variant);
  if (l.pattern === "koi") p += 300;
  if (l.pattern === "marble") p += 200;
  if (l.tail === "crowntail") p += 200;
  if (l.band === "clear") p += 200;
  if (l.color === "mustardgas") p += 200;
  return p;
}

export type ItemKind = "plant" | "decor" | "gear" | "food";

export interface CatalogItem {
  id: string;
  kind: ItemKind;
  name: string;
  price: number; // cents
  blurb: string;
  /** plant oxygen production per second */
  o2?: number;
  /** footprint radius for fish avoidance */
  radius?: number;
  height?: number;
  unique?: boolean;
  requires?: string;
  food?: { type: FoodType; amount: number };
}

export type FoodType = "flake" | "pellet";

export const CATALOG: CatalogItem[] = [
  { id: "grass", kind: "plant", name: "Ribbon Grass", price: 300, blurb: "Tall swaying ribbons. +O₂", o2: 0.16, radius: 0.35, height: 3 },
  { id: "fern", kind: "plant", name: "Fern Stem", price: 400, blurb: "Leafy stems with lots of leaves. +O₂", o2: 0.2, radius: 0.35, height: 2.6 },
  { id: "sword", kind: "plant", name: "Sword Plant", price: 500, blurb: "Big broad leaves. ++O₂", o2: 0.26, radius: 0.55, height: 2.2 },
  { id: "rocks", kind: "decor", name: "Pebble Rocks", price: 200, blurb: "A cozy rock pile.", radius: 0.55, height: 0.7 },
  { id: "arch", kind: "decor", name: "Stone Arch", price: 700, blurb: "Fish love to swim through it!", radius: 0.3, height: 1.6 },
  { id: "castle", kind: "decor", name: "Castle", price: 1000, blurb: "A tiny castle with towers.", radius: 0.75, height: 2.2 },
  { id: "wood", kind: "decor", name: "Driftwood", price: 500, blurb: "Twisty old branch.", radius: 0.6, height: 1.1 },
  { id: "bubbler", kind: "gear", name: "Air Bubbler", price: 800, blurb: "Pumps bubbles. Big O₂ boost.", unique: true },
  { id: "heater", kind: "gear", name: "Heater", price: 1000, blurb: "Warms water toward your target temp.", unique: true },
  { id: "chiller", kind: "gear", name: "Chiller", price: 1200, blurb: "Cools water toward your target temp.", unique: true },
  { id: "filter2", kind: "gear", name: "Filter Lv 2", price: 1000, blurb: "Cleaner water, room for more fish.", unique: true },
  { id: "filter3", kind: "gear", name: "Filter Lv 3", price: 2000, blurb: "Best filter. Even more room.", unique: true, requires: "filter2" },
  { id: "flakes", kind: "food", name: "Flake Food ×25", price: 150, blurb: "Floats, then drifts down slowly.", food: { type: "flake", amount: 25 } },
  { id: "pellets", kind: "food", name: "Treat Pellets ×10", price: 250, blurb: "Sinks fast. Extra filling + happy!", food: { type: "pellet", amount: 10 } },
];

export const catalogById = (id: string) => CATALOG.find((c) => c.id === id)!;

export const FISH_NAMES = [
  "Bubbles", "Noodle", "Pickle", "Ziggy", "Mango", "Pebble", "Sunny", "Waffles", "Biscuit", "Comet",
  "Mochi", "Taco", "Sprinkles", "Captain Fin", "Jellybean", "Doodle", "Splash", "Pip", "Nugget", "Blueberry",
  "Marble", "Gizmo", "Coco", "Turbo", "Peanut", "Squiggle", "Rocket", "Ripple", "Maple", "Zoom",
];

export const PAY = {
  feedFlake: 5, // per flake piece eaten while hungry (4 pieces per pinch)
  feedPellet: 30,
  algae: 5,
  waste: 10,
  checkinMax: 250,
};
