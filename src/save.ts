// localStorage persistence of the whole game state.
import { FISH_NAMES, SPECIES, type SpeciesId, type TankSize } from "./config";

export interface FishSave {
  id: number;
  species: SpeciesId;
  variant: string;
  /** random pattern seed (koi patches). Older saves don't have one and fall back to the id. */
  seed?: number;
  /** babies: 0.4..1 of full size (missing = grown up) */
  grow?: number;
  /** hatched in the player's tank rather than bought: rehoming it pays a much smaller gift */
  bred?: boolean;
  name: string;
  hunger: number;
  happiness: number;
  health: number;
  /** passed away from neglect; stays floating until the player removes it */
  dead?: boolean;
  x: number;
  y: number;
  z: number;
}

export interface ItemSave {
  /** a goldfish dug this plant up: no oxygen until replanted */
  up?: boolean;
  /** floating plants (duckweed): how big the raft has grown, 0.2 .. 1.6 (missing = 1) */
  size?: number;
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
  /** where movable gear was dragged to (filter / heater / chiller slide along the back; the bubbler goes anywhere) */
  gearPos?: Record<string, { x: number; z: number }>;
  /** 2 = the Lv 1 filter is bought gear (v2.1); older saves came with it free */
  gearV?: number;
  /** which tank the game is set up for (older saves: medium, the original). Read by config/tank.ts when the page loads */
  tank?: TankSize;
  food: { flake: number; pellet: number };
  /** medicine doses in the cabinet */
  medicine: number;
  /** water conditioner doses (older saves: none) */
  conditioner?: number;
  env: {
    cleanliness: number;
    oxygen: number;
    temp: number;
    targetTemp: number;
    bubblerOn: boolean;
    /** the tank lid switch (older saves / once bought: on) */
    lidOn?: boolean;
    /** auto feeder switch (older saves: on) */
    feederOn?: boolean;
    /** auto feeder food (Lv 1+; older saves: flake) */
    feederFood?: "flake" | "pellet";
    /** pinches per feeding, 1..5 (Lv 2+; default 1) */
    feederAmount?: number;
    /** hunger sensor switch (Lv 3; default on) */
    feederSensor?: boolean;
    /** auto feeder interval in in-game hours (older saves: 4) */
    feederHours?: number;
    /** seconds of slower dirt left after using water conditioner */
    conditionerT?: number;
    heaterOn: boolean;
    chillerOn: boolean;
    lightOn: boolean;
    /** Tank Light brightness 0 Low · 1 Medium · 2 High (older saves: Medium) */
    lightLevel?: number;
    /** Tank Light colour (Lv 2; older saves: cool white) */
    lightColor?: number;
    /** Tank Light Lv 3 auto mode: on by day, off at night */
    lightAuto?: boolean;
    /** Tank Light Lv 3: glow dim blue at night instead of switching off (needs auto mode) */
    lightMoon?: boolean;
    waste: number[]; // flattened x,z pairs
    /** algae spots on the glass (see CleaningSystem.toSave); older saves grow them back from cleanliness */
    algae?: number[];
    wasteK?: number[]; // size factor per waste piece (older saves: all average)
    /** empty shells left by snails that died: species, variant, position, size, turn */
    shells?: { s: SpeciesId; v: string; x: number; z: number; k: number; r: number }[];
    /** food in the water or on the gravel (see FoodSystem.toSave) */
    food?: number[];
    /** seconds left for each shrimp that died: its remains break down unseen, fouling the water (algae grows) */
    decay?: number[];
  };
  /** snails that climbed out of an open tank: waiting on the sideboard to be tapped back in, or they dry out */
  escaped?: { s: FishSave; /** seconds before it dries out */ left: number; x: number; z: number; face: number }[];
  /** tank look: back-panel background + substrate colour ids (see scene/look.ts) */
  look: { background: string; substrate: string; /** "glass" = rimless, no frame (older saves: framed) */ frame?: "framed" | "glass"; /** owned look ids, "bg:ocean" / "sub:black" */ owned: string[] };
  /** legacy (before random check-ins): seconds until the next one */
  checkinTimer?: number;
  /** play time (state.time) of the next parents' check-in, and of the last one (for the ring) */
  checkinAt?: number;
  checkinFrom?: number;
  nextId: number;
  time: number; // play seconds
  savedAt: number; // epoch ms
  /** the game was paused when last saved: reopening it stays paused and counts no time away */
  paused?: boolean;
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

/** the starter pets: one random pick from the original fish; a tetra comes as a school of 3, since a lone one is unhappy */
const STARTERS: SpeciesId[] = ["betta", "guppy", "tetra", "goldfish"];
function starterFish(): FishSave[] {
  const species = STARTERS[Math.floor(Math.random() * STARTERS.length)];
  const n = SPECIES[species].schooling ? 3 : 1;
  const names = [...FISH_NAMES].sort(() => Math.random() - 0.5);
  return Array.from({ length: n }, (_, i) => ({ id: i + 1, species, variant: SPECIES[species].variants[0].id, name: names[i], hunger: 60, happiness: 75, health: 100, x: (i - (n - 1) / 2) * 0.8, y: 3, z: 0 }));
}

export function defaultState(): GameState {
  return {
    version: 1,
    cents: 500,
    fish: starterFish(),
    items: [],
    gear: [],
    gearV: 2,
    tank: "small",
    food: { flake: 25, pellet: 3 },
    medicine: 1,
    env: {
      cleanliness: 88,
      oxygen: 80,
      temp: 24.5,
      targetTemp: 25,
      bubblerOn: true,
      heaterOn: true,
      chillerOn: true,
      lightOn: true,
      waste: [],
    },
    look: { background: "classic", substrate: "sand", owned: ["bg:classic", "sub:sand"] },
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
    // saves from before tank sizes have the original (medium) tank, and so own that upgrade
    if (!s.tank) s.tank = "medium";
    s.gear = s.gear ?? [];
    if (s.tank !== "small" && !s.gear.includes("tankM")) s.gear.push("tankM");
    if (s.tank === "large" && !s.gear.includes("tankL")) s.gear.push("tankL");
    // saves from before v2.1 had the Lv 1 filter built in: keep it as owned gear
    if (!s.gearV) {
      s.gear = s.gear ?? [];
      if (!s.gear.includes("filter1")) s.gear.unshift("filter1");
      s.gearV = 2;
    }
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

/** the saved game as text, for saving to a file */
export function exportSave(): string {
  return localStorage.getItem(KEY) ?? JSON.stringify(defaultState());
}

/** check imported text is a saved game and store it; returns an error message, or null when it worked */
export function importSave(raw: string): string | null {
  let s: GameState;
  try {
    s = JSON.parse(raw.trim());
  } catch {
    return "That file isn't saved game data";
  }
  if (!s || typeof s !== "object" || s.version !== 1 || !Array.isArray(s.fish)) return "That file isn't saved game data";
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    return "Couldn't store the data";
  }
  return null;
}
