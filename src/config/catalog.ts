// The Supplies catalog: plants, decor, gear, food and care items, plus Tank Light settings.

import type { TankSize } from "./tank";

export type ItemKind = "plant" | "decor" | "gear" | "food" | "care";
export type FoodType = "flake" | "pellet";

export interface CatalogItem {
  id: string;
  kind: ItemKind;
  name: string;
  /** scientific (Latin) name, for plants */
  scientific?: string;
  price: number; // cents
  blurb: string;
  /** plant oxygen production per second */
  o2?: number;
  /** footprint radius for fish avoidance */
  radius?: number;
  height?: number;
  /**
   * Tight collision shapes, in the model's own coordinates (x, z from the item's origin; r radius; h height above the gravel).
   * Pets are blocked by each circle below its height (so they swim over, under and around the model, not a big round blob).
   * `walk` shapes are low enough for snails and shrimp to crawl up onto: they climb over the top instead of being pushed round.
   */
  parts?: { x: number; z: number; r: number; h: number; walk?: boolean }[];
  /** only for crawling pets to stand on (leaves, moss): fish ignore it */
  soft?: boolean;
  /**
   * A hollow hideout pets can swim into. The room inside is a circle (centre cx, cz from the item's origin before it is
   * turned, radius r, height h); the doorway faces local angle `door` (0 = toward the front glass) with half-width doorW
   * and height doorH.
   */
  hollow?: { cx: number; cz: number; r: number; h: number; door: number; doorW: number; doorH: number };
  /** a plant that floats on the water surface instead of rooting in the gravel */
  floating?: boolean;
  unique?: boolean;
  /** too big for the small tanks: only sold (and placed) once the tank is this size or bigger */
  minTank?: TankSize;
  requires?: string;
  /** a whole new tank: bought again for each one (up to MAX_TANKS), at a price that rises with the tanks already owned */
  extraTank?: boolean;
  food?: { type: FoodType; amount: number };
  /** fish care supplies (medicine doses) */
  care?: { type: "medicine" | "conditioner"; amount: number };
}

/** Tank Light brightness levels: label and strength (1 = the original light) */
export const LIGHT_LEVELS = [
  { name: "Low", power: 0.6 },
  { name: "Medium", power: 1 },
  { name: "High", power: 1.4 },
] as const;
/** RGB presets for the Lv 2 light (any colour can be picked too) */
export const LIGHT_COLORS = [0xeaf6ff, 0xfff1c9, 0xff9a62, 0xff5a7a, 0xc07bff, 0x6aa8ff, 0x4de3d0, 0x6fe07a];
export const LIGHT_WHITE = 0xeaf6ff;
/** the dim blue glow of Lv 3's moonlight mode */
export const LIGHT_MOON = 0x7aa0ff;
/** moonlight brightness levels: label and how bright it glows next to the full light (Soft = the original glow) */
export const MOON_LEVELS = [
  { name: "Faint", power: 0.15 },
  { name: "Soft", power: 0.3 },
  { name: "Bright", power: 0.5 },
] as const;

export const CATALOG: CatalogItem[] = [
  { id: "grass", kind: "plant", name: "Ribbon Grass", scientific: "Vallisneria spiralis", price: 300, blurb: "Tall swaying ribbons. +O₂", o2: 0.16, radius: 0.35, height: 3 },
  { id: "fern", kind: "plant", name: "Fern Stem", scientific: "Microsorum pteropus", price: 400, blurb: "Leafy stems with lots of leaves. +O₂", o2: 0.2, radius: 0.35, height: 2.6 },
  { id: "sword", kind: "plant", name: "Sword Plant", scientific: "Echinodorus bleheri", price: 500, blurb: "Big broad leaves. ++O₂", o2: 0.26, radius: 0.55, height: 2.2, parts: [{ x: 0, z: 0, r: 0.28, h: 2.2 }] },
  { id: "moss", kind: "plant", name: "Java Moss Carpet", scientific: "Taxiphyllum barbieri", price: 350, blurb: "A soft green mat for the floor. +O₂", o2: 0.12, radius: 0.6, height: 0.25, parts: [{ x: 0, z: 0, r: 0.6, h: 0.25, walk: true }], soft: true },
  { id: "anubias", kind: "plant", name: "Anubias", scientific: "Anubias barteri", price: 450, blurb: "Thick, dark, rounded leaves. +O₂", o2: 0.18, radius: 0.4, height: 1.1, parts: [{ x: 0, z: 0, r: 0.38, h: 0.4, walk: true }], soft: true },
  { id: "duckweed", kind: "plant", name: "Duckweed", scientific: "Lemna minor", price: 250, blurb: "Tiny leaves floating on the surface. +O₂", o2: 0.1, radius: 0.5, height: 0.05, floating: true },
  { id: "rocks", kind: "decor", name: "Pebble Rocks", price: 200, blurb: "A cozy rock pile.", radius: 0.55, height: 0.7, parts: [{ x: 0, z: 0, r: 0.45, h: 0.52, walk: true }, { x: 0.5, z: 0.15, r: 0.3, h: 0.38, walk: true }, { x: -0.42, z: 0.25, r: 0.23, h: 0.26, walk: true }, { x: 0.15, z: 0.45, r: 0.17, h: 0.2, walk: true }] },
  { id: "arch", kind: "decor", name: "Stone Arch", price: 700, blurb: "Fish love to swim through it!", radius: 0.3, height: 1.6, parts: [{ x: -0.78, z: 0, r: 0.34, h: 0.3, walk: true }, { x: 0.78, z: 0, r: 0.34, h: 0.3, walk: true }, { x: -0.76, z: 0, r: 0.2, h: 1.15 }, { x: 0.76, z: 0, r: 0.2, h: 1.15 }] },
  { id: "castle", kind: "decor", name: "Castle", price: 1000, blurb: "A tiny castle with towers.", radius: 0.75, height: 2.2, parts: [{ x: 0, z: 0, r: 0.45, h: 1.1 }, { x: -0.6, z: 0, r: 0.28, h: 2.1 }, { x: 0.6, z: 0, r: 0.28, h: 2.1 }] },
  { id: "wood", kind: "decor", name: "Driftwood", price: 500, blurb: "Twisty old branch.", radius: 0.6, height: 1.1, parts: [{ x: -0.8, z: 0.02, r: 0.15, h: 0.28, walk: true }, { x: -0.3, z: 0.08, r: 0.16, h: 0.5, walk: true }, { x: 0.2, z: -0.03, r: 0.15, h: 0.75 }, { x: 0.65, z: 0.03, r: 0.15, h: 1.15 }] },
  { id: "chest", kind: "decor", name: "Treasure Chest", price: 800, blurb: "Gold coins and a gem inside!", radius: 0.55, height: 0.85, parts: [{ x: -0.25, z: 0, r: 0.32, h: 0.42, walk: true }, { x: 0.25, z: 0, r: 0.32, h: 0.42, walk: true }, { x: 0, z: -0.3, r: 0.3, h: 0.8 }] },
  { id: "wreck", kind: "decor", name: "Shipwreck", price: 1200, blurb: "A sunken ship with a ragged sail.", radius: 1.0, height: 1.6, parts: [{ x: -0.65, z: 0, r: 0.45, h: 0.36, walk: true }, { x: 0, z: 0, r: 0.5, h: 0.42, walk: true }, { x: 0.65, z: 0, r: 0.42, h: 0.32, walk: true }, { x: -0.7, z: 0, r: 0.28, h: 0.58 }, { x: 0.15, z: 0, r: 0.1, h: 1.6 }] },
  { id: "pot", kind: "decor", name: "Clay Pot", price: 400, blurb: "A cozy hideout on its side. Small pets can swim inside.", radius: 0.45, height: 0.75, hollow: { cx: 0, cz: 0.1, r: 0.27, h: 0.66, door: 0, doorW: 0.22, doorH: 0.62 }, parts: [{ x: 0, z: 0, r: 0.34, h: 0.75 }] },
  { id: "statue", kind: "decor", name: "Sunken Statue", price: 900, blurb: "An ancient stone head, mossy at the base.", radius: 0.5, height: 1.5, parts: [{ x: 0, z: 0, r: 0.45, h: 0.2, walk: true }, { x: 0, z: 0, r: 0.3, h: 1.6 }] },
  { id: "basking", kind: "decor", name: "Basking Platform", price: 700, blurb: "A turf ramp that hangs on the left or right glass from suction cups: a long deck and a short ramp down into the water. Turtles walk up it to rest mostly out of the water. Needs a Medium or Large Tank.", radius: 1.5, height: 0.5, minTank: "medium" },
  { id: "pirate", kind: "decor", name: "Pirate Ship", price: 1500, blurb: "A little sheep-headed pirate ship with a skull-and-crossbones sail.", radius: 1.15, height: 2.6, parts: [{ x: -0.55, z: 0, r: 0.4, h: 0.55, walk: true }, { x: 0, z: 0, r: 0.44, h: 0.62, walk: true }, { x: 0.55, z: 0, r: 0.38, h: 0.55, walk: true }, { x: 0.05, z: 0, r: 0.14, h: 2.6 }] },
  { id: "pineapple", kind: "decor", name: "Pineapple House", price: 1100, blurb: "A hollow pineapple hut. Small pets can swim in through the door.", radius: 0.62, height: 2.0, hollow: { cx: 0, cz: 0, r: 0.46, h: 1.15, door: 0, doorW: 0.17, doorH: 0.52 }, parts: [{ x: 0, z: 0, r: 0.52, h: 1.4 }, { x: 0, z: 0, r: 0.3, h: 2.0 }] },
  { id: "seiryu", kind: "decor", name: "Black Seiryu Stone", price: 600, blurb: "Craggy dark rock with white veins.", radius: 0.6, height: 1.2, parts: [{ x: 0, z: 0, r: 0.36, h: 1.2 }, { x: -0.5, z: 0.15, r: 0.26, h: 0.85 }, { x: 0.5, z: 0.1, r: 0.24, h: 0.5, walk: true }, { x: 0.12, z: 0.42, r: 0.16, h: 0.22, walk: true }] },
  { id: "bubbler", kind: "gear", name: "Air Bubbler", price: 800, blurb: "Pumps bubbles. Big O₂ boost.", unique: true },
  { id: "heater", kind: "gear", name: "Heater", price: 1000, blurb: "Warms water toward your target temp.", unique: true },
  { id: "chiller", kind: "gear", name: "Chiller", price: 1200, blurb: "Cools water toward your target temp.", unique: true },
  { id: "light", kind: "gear", name: "Tank Light Lv 1", price: 900, blurb: "LED bar with 3 brightness levels: plants make more O₂, and the tank glows at night.", unique: true },
  { id: "light2", kind: "gear", name: "Tank Light Lv 2", price: 1500, blurb: "Adds RGB: pick any colour for your tank, move where the beam shines from, and make it narrow or wide.", unique: true, requires: "light" },
  { id: "light3", kind: "gear", name: "Tank Light Lv 3", price: 2500, blurb: "Auto mode: turns itself on and off with day and night (shine by day or by night), with an optional moonlight glow.", unique: true, requires: "light2" },
  { id: "feeder", kind: "gear", name: "Auto Feeder Lv 1", price: 1500, blurb: "Drops a pinch on a timer you set, and you pick the food: flakes or treat pellets. Uses your stock.", unique: true },
  { id: "feeder2", kind: "gear", name: "Auto Feeder Lv 2", price: 2000, blurb: "Adds portion control: choose how many pinches it drops each time.", unique: true, requires: "feeder" },
  { id: "feeder3", kind: "gear", name: "Auto Feeder Lv 3", price: 3000, blurb: "Adds a hunger sensor: when a fish begs at the top of the tank, it dispenses food straight away.", unique: true, requires: "feeder2" },
  { id: "lid", kind: "gear", name: "Tank Lid", price: 600, blurb: "Keeps snails from climbing out and holds the heat in. Tap the top of the tank to put it on or take it off. Off lets you look in from the side and top.", unique: true },
  { id: "tankS", kind: "gear", name: "Small Tank", price: 2000, blurb: "Grows the tank you're looking at out of the Tiny Tank: 12 pets, 10 plants and decor. Your pets and gear stay.", unique: true },
  { id: "tankM", kind: "gear", name: "Medium Tank", price: 6000, blurb: "A roomier tank: 30 pets, 16 plants and decor. Your pets and gear stay. Needs the Small Tank.", unique: true, requires: "tankS" },
  { id: "tankL", kind: "gear", name: "Large Tank", price: 15000, blurb: "The biggest tank: 40 pets, 24 plants and decor, a real underwater garden. Needs the Medium Tank.", unique: true, requires: "tankM" },
  { id: "filter1", kind: "gear", name: "Filter Lv 1", price: 400, blurb: "Keeps the water cleaner and makes room for more fish.", unique: true },
  { id: "filter2", kind: "gear", name: "Filter Lv 2", price: 1000, blurb: "Cleaner water, room for more fish.", unique: true, requires: "filter1" },
  { id: "filter3", kind: "gear", name: "Filter Lv 3", price: 2000, blurb: "Best filter. Even more room.", unique: true, requires: "filter2" },
  { id: "tankExtra", kind: "gear", name: "Extra Tank", price: 1000, blurb: "A new Tiny Tank with its own pets, gear and look, ready to grow with the tank upgrades. Switch tanks from My Tanks, the button under the clock.", extraTank: true },
  { id: "flakes", kind: "food", name: "Flake Food ×25", price: 150, blurb: "Floats, then drifts down slowly.", food: { type: "flake", amount: 25 } },
  { id: "pellets", kind: "food", name: "Treat Pellets ×10", price: 250, blurb: "Sinks fast. Extra filling + happy!", food: { type: "pellet", amount: 10 } },
  { id: "conditioner", kind: "care", name: "Water Conditioner ×3", price: 300, blurb: "A quick fix for dirty water: +20% clean and slower dirt for 3 minutes. Use it in Tank → Water.", care: { type: "conditioner", amount: 3 } },
  { id: "medicine", kind: "care", name: "Fish Medicine ×2", price: 400, blurb: "Cures a sick fish. Treat from Tank → Pets.", care: { type: "medicine", amount: 2 } },
];

/** the most tanks a player can own */
export const MAX_TANKS = 4;
/** what an Extra Tank costs (cents): the same every time; it arrives Tiny, and growing it is the real expense */
export function extraTankPrice(_owned: number): number {
  return 1000;
}

export const catalogById = (id: string) => CATALOG.find((c) => c.id === id)!;
