// localStorage persistence of the whole game state.
import type { SpeciesId } from "./config";

export interface FishSave {
  id: number;
  species: SpeciesId;
  variant: string;
  /** random pattern seed (koi patches). Older saves don't have one and fall back to the id. */
  seed?: number;
  name: string;
  hunger: number;
  happiness: number;
  health: number;
  x: number;
  y: number;
  z: number;
}

export interface ItemSave {
  uid: number;
  id: string; // catalog id
  x: number;
  z: number;
  rot: number;
}

export interface GameState {
  version: number;
  cents: number;
  fish: FishSave[];
  items: ItemSave[];
  gear: string[]; // owned unique gear ids
  food: { flake: number; pellet: number };
  env: {
    cleanliness: number;
    oxygen: number;
    temp: number;
    targetTemp: number;
    bubblerOn: boolean;
    heaterOn: boolean;
    chillerOn: boolean;
    waste: number[]; // flattened x,z pairs
  };
  /** tank look: back-panel background + substrate colour ids (see scene/look.ts) */
  look: { background: string; substrate: string; /** owned look ids, "bg:ocean" / "sub:black" */ owned: string[] };
  checkinTimer: number;
  nextId: number;
  time: number; // play seconds
  savedAt: number; // epoch ms
  stats: { earned: number; fed: number; scrubbed: number };
  /** pet store tanks (generated on first visit) */
  store?: StoreTankSave[];
}

/** One fish waiting in a store tank. */
export interface StockFish {
  variant: string;
  seed: number;
}
export interface StoreTankSave {
  species: SpeciesId;
  fish: StockFish[];
  /** epoch ms of the next delivery */
  restockAt: number;
}

const KEY = "splashscreen.save.v1";
/** save key from before the rename to Splashscreen: still read so nobody loses their tank */
const OLD_KEY = "fishtank.save.v1";

export function defaultState(): GameState {
  return {
    version: 1,
    cents: 500,
    fish: [
      { id: 1, species: "betta", variant: "halfmoon-solid-red", name: "Bubbles", hunger: 60, happiness: 75, health: 100, x: 0, y: 3, z: 0 },
      { id: 2, species: "tetra", variant: "neon", name: "Zoom", hunger: 60, happiness: 75, health: 100, x: -2, y: 2, z: 0.5 },
      { id: 3, species: "tetra", variant: "neon", name: "Pip", hunger: 60, happiness: 75, health: 100, x: -1.6, y: 2.2, z: -0.4 },
    ],
    items: [
      { uid: 4, id: "grass", x: -2.8, z: -1.2, rot: 0.3 },
      { uid: 5, id: "rocks", x: 2.4, z: -0.6, rot: 1.2 },
    ],
    gear: [],
    food: { flake: 25, pellet: 3 },
    env: {
      cleanliness: 88,
      oxygen: 80,
      temp: 24.5,
      targetTemp: 25,
      bubblerOn: true,
      heaterOn: true,
      chillerOn: true,
      waste: [],
    },
    look: { background: "classic", substrate: "sand", owned: ["bg:classic", "sub:sand"] },
    checkinTimer: 60,
    nextId: 10,
    time: 0,
    savedAt: Date.now(),
    stats: { earned: 0, fed: 0, scrubbed: 0 },
  };
}

export function loadState(): GameState {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY);
    if (!raw) return defaultState();
    const s = JSON.parse(raw) as GameState;
    if (!s || s.version !== 1) return defaultState();
    // fill any keys added later
    const d = defaultState();
    return { ...d, ...s, env: { ...d.env, ...s.env }, food: { ...d.food, ...s.food }, stats: { ...d.stats, ...s.stats }, look: { ...d.look, ...s.look, owned: [...new Set([...d.look.owned, ...(s.look?.owned ?? [])])] } };
  } catch {
    return defaultState();
  }
}

export function writeState(s: GameState) {
  s.savedAt = Date.now();
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage full / private mode: ignore */
  }
}

export function clearState() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(OLD_KEY);
}
