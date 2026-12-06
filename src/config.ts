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

export interface Variant {
  id: string;
  name: string;
  /** colors are hex numbers; meaning depends on species builder */
  body: number[];
  fin: number[];
}

export interface SpeciesDef {
  id: SpeciesId;
  name: string;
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
      { id: "blossom", name: "Pink Halfmoon", body: [0xfbeaf4, 0xff9fcf], fin: [0xff4fa8, 0xffeaf5] },
    ],
  },
  guppy: {
    id: "guppy",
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
      { id: "sunset", name: "Red Delta", body: [0xc8d6dc, 0x9fc6e0], fin: [0xff4a2e, 0xffc94a] },
    ],
  },
  tetra: {
    id: "tetra",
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
      { id: "neon", name: "Neon", body: [0xe8eef2, 0x18c6ff], fin: [0xe62e3c, 0xdfe8ee] },
    ],
  },
  goldfish: {
    id: "goldfish",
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
      { id: "classic", name: "Orange Fantail", body: [0xffc04d, 0xff7a1a], fin: [0xff9b2e, 0xffe0a0] },
    ],
  },
};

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
