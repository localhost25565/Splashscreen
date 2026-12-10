// localStorage persistence of the whole game state.
//
// The game can have several tanks. In memory, GameState is flat: the active tank's fields (fish, items, gear, env, …)
// sit beside the player's own (money, food, stats, …), so every system works on "the tank" as before. The other tanks
// wait in `tanks`. On disk (version 2) the tank fields live only inside `tanks`; writeState packs the active tank in.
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
  /** ill (health fell under 30 and hasn't climbed back over 55 yet) */
  sick?: boolean;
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

/** Everything that belongs to one tank. The active tank's copy in `GameState.tanks` is refreshed on every save. */
export interface TankSave {
  name: string;
  tank: TankSize;
  fish: FishSave[];
  items: ItemSave[];
  gear: string[];
  gearPos?: Record<string, { x: number; z: number }>;
  gearV?: number;
  env: GameState["env"];
  escaped?: GameState["escaped"];
  look: { background: string; substrate: string; frame?: "framed" | "glass" };
  /** epoch ms this tank was last running: time away is counted per tank */
  savedAt: number;
}

export interface GameState {
  version: number;
  /** all tanks; the active one's entry is stale between saves (its live data is the flat fields below) */
  tanks: TankSave[];
  /** which tank is on the sideboard */
  active: number;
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
    /** Tank Light Lv 3 auto mode: shine by day (off at night) or by night (off by day) (older saves: day) */
    lightSchedule?: "day" | "night";
    /** moonlight brightness 0 Faint · 1 Soft · 2 Bright (older saves: Soft) */
    lightMoonLevel?: number;
    /** Tank Light Lv 2: where the lamp's vertex sits, -1..1 left/right along the bar and back/front (older saves: centred) */
    lightX?: number;
    lightZ?: number;
    /** Tank Light Lv 2: how wide the beam's cone is, 0 narrow ... 1 wide (older saves: 0.5, the original cone) */
    lightWidth?: number;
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
  const names = [...FISH_NAMES];
  for (let i = names.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [names[i], names[j]] = [names[j], names[i]];
  }
  return Array.from({ length: n }, (_, i) => ({ id: i + 1, species, variant: SPECIES[species].variants[0].id, name: names[i], hunger: 60, happiness: 75, health: 100, x: (i - (n - 1) / 2) * 0.8, y: 3, z: 0 }));
}

/** an empty tank's water, gear and look, as a brand-new game starts with */
function freshEnv(): GameState["env"] {
  return {
    cleanliness: 88,
    oxygen: 80,
    temp: 24.5,
    targetTemp: 25,
    bubblerOn: true,
    heaterOn: true,
    chillerOn: true,
    lightOn: true,
    waste: [],
  };
}

/** a new, empty Small tank (bought as an extra tank) */
export function newTank(name: string): TankSave {
  return { name, tank: "tiny", fish: [], items: [], gear: [], gearV: 2, env: freshEnv(), look: { background: "classic", substrate: "sand" }, savedAt: Date.now() };
}

export function defaultState(): GameState {
  return {
    version: 2,
    tanks: [newTank("Tank 1")],
    active: 0,
    cents: 500,
    fish: starterFish(),
    items: [],
    gear: [],
    gearV: 2,
    tank: "tiny",
    food: { flake: 25, pellet: 3 },
    medicine: 1,
    env: freshEnv(),
    look: { background: "classic", substrate: "sand", owned: ["bg:classic", "sub:sand"] },
    nextId: 10,
    time: 0,
    savedAt: Date.now(),
    stats: { earned: 0, fed: 0, scrubbed: 0 },
  };
}

/** the active tank's flat fields, packed into a TankSave */
function packTank(s: GameState): TankSave {
  return {
    name: s.tanks[s.active]?.name ?? `Tank ${s.active + 1}`,
    tank: s.tank ?? "tiny",
    fish: s.fish,
    items: s.items,
    gear: s.gear,
    gearPos: s.gearPos,
    gearV: s.gearV,
    env: s.env,
    escaped: s.escaped,
    look: { background: s.look.background, substrate: s.look.substrate, frame: s.look.frame },
    savedAt: s.savedAt,
  };
}

/** copy a tank into the flat fields, making it the active one */
function unpackTank(s: GameState, i: number) {
  const t = s.tanks[i];
  s.active = i;
  s.tank = t.tank;
  s.fish = t.fish;
  s.items = t.items;
  s.gear = t.gear;
  s.gearPos = t.gearPos;
  s.gearV = t.gearV;
  s.env = t.env;
  s.escaped = t.escaped;
  s.look = { ...t.look, owned: s.look.owned };
  s.savedAt = t.savedAt;
}

/** what is written to disk: the player's fields plus all tanks, without the flat copy of the active tank */
function toDisk(s: GameState) {
  s.tanks[s.active] = packTank(s);
  const { fish: _f, items: _i, gear: _g, gearPos: _gp, gearV: _gv, env: _e, escaped: _x, tank: _t, ...rest } = s;
  return { ...rest, version: 2, look: { owned: s.look.owned }, savedAt: Date.now() };
}

/** fill keys added in later versions of a tank */
function fixTank(t: TankSave, d: TankSave) {
  t.gear = t.gear ?? [];
  // saves from before tank sizes have the original (medium) tank, and so own that upgrade
  if (!t.tank) t.tank = "medium";
  // every size above Tiny owns the upgrades below it (saves from before the Tiny Tank started Small)
  if (t.tank !== "tiny" && !t.gear.includes("tankS")) t.gear.push("tankS");
  if (t.tank !== "tiny" && t.tank !== "small" && !t.gear.includes("tankM")) t.gear.push("tankM");
  if (t.tank === "large" && !t.gear.includes("tankL")) t.gear.push("tankL");
  // saves from before v2.1 had the Lv 1 filter built in: keep it as owned gear
  if (!t.gearV) {
    if (!t.gear.includes("filter1")) t.gear.unshift("filter1");
    t.gearV = 2;
  }
  t.fish = t.fish ?? [];
  t.items = t.items ?? [];
  t.env = { ...d.env, ...t.env };
  t.look = { ...d.look, ...t.look };
  t.savedAt = t.savedAt ?? Date.now();
}

/** a version 1 save (one tank, all fields flat) as a version 2 one */
function fromV1(s: GameState & { look: GameState["look"] }): GameState {
  const tank: TankSave = {
    name: "Tank 1",
    tank: s.tank ?? "medium",
    fish: s.fish,
    items: s.items,
    gear: s.gear,
    gearPos: s.gearPos,
    gearV: s.gearV,
    env: s.env,
    escaped: s.escaped,
    look: { ...defaultState().look, ...(s.look?.background ? { background: s.look.background } : {}), ...(s.look?.substrate ? { substrate: s.look.substrate } : {}), ...(s.look?.frame ? { frame: s.look.frame } : {}) },
    savedAt: s.savedAt,
  };
  return { ...s, version: 2, tanks: [tank], active: 0, look: { ...s.look, owned: s.look?.owned ?? [] } };
}

export function loadState(): GameState {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY);
    if (!raw) return defaultState();
    let s = JSON.parse(raw) as GameState;
    if (!s || (s.version !== 1 && s.version !== 2)) return defaultState();
    if (s.version === 1) s = fromV1(s);
    if (!Array.isArray(s.tanks) || !s.tanks.length) return defaultState();
    const d = defaultState();
    const dt = d.tanks[0];
    for (const t of s.tanks) fixTank(t, dt);
    s.active = Math.min(Math.max(0, s.active | 0), s.tanks.length - 1);
    // a game saved while paused counts no time away, for the tanks waiting on the shelf too
    if (s.paused && s.savedAt) {
      const gap = Math.max(0, Date.now() - s.savedAt);
      s.tanks.forEach((t, i) => i !== s.active && (t.savedAt += gap));
    }
    const out: GameState = { ...d, ...s, food: { ...d.food, ...s.food }, stats: { ...d.stats, ...s.stats }, look: { ...d.look, owned: [...new Set([...d.look.owned, ...(s.look?.owned ?? [])])] } };
    unpackTank(out, out.active);
    return out;
  } catch {
    return defaultState();
  }
}

export function writeState(s: GameState) {
  s.savedAt = Date.now();
  try {
    localStorage.setItem(KEY, JSON.stringify(toDisk(s)));
  } catch {
    /* storage full / private mode: ignore */
  }
}

/** pack the running tank, make tank `i` the active one and save. The page must reload to build the new tank. */
export function switchTank(s: GameState, i: number) {
  if (i === s.active || !s.tanks[i]) return;
  s.savedAt = Date.now();
  s.tanks[s.active] = packTank(s);
  unpackTank(s, i);
  s.paused = false;
  try {
    localStorage.setItem(KEY, JSON.stringify(toDisk(s)));
  } catch {
    /* ignore */
  }
}

export function clearState() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(OLD_KEY);
}

/** the saved game as text, for saving to a file */
export function exportSave(): string {
  return localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY) ?? JSON.stringify(defaultState());
}

/** check imported text is a saved game and store it; returns an error message, or null when it worked */
export function importSave(raw: string): string | null {
  let s: GameState;
  try {
    s = JSON.parse(raw.trim());
  } catch {
    return "That file isn't saved game data";
  }
  const ok = s && typeof s === "object" && ((s.version === 1 && Array.isArray(s.fish)) || (s.version === 2 && Array.isArray(s.tanks) && s.tanks.length > 0));
  if (!ok) return "That file isn't saved game data";
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    return "Couldn't store the data";
  }
  return null;
}
