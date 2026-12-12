// localStorage persistence of the whole game state.
//
// The game can have several tanks. In memory, GameState is flat: the active tank's fields (fish, items, gear, env, …)
// sit beside the player's own (money, food, stats, …), so every system works on "the tank" as before. The other tanks
// wait in `tanks`. On disk (version 2) the tank fields live only inside `tanks`; writeState packs the active tank in.
import { isPhoto } from "./ui/photo";
import { CATALOG, FISH_NAMES, MAX_TANKS, SPECIES, TANK_SIZES, normalizeVariant, type SpeciesId, type TankSize } from "./config";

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
  /** seconds spent at zero health so far: the countdown to dying carries on after a reload or tank switch */
  critical?: number;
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
  /** kept off the server: friends can't see or visit it */
  hidden?: true;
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
    /** pinches per feeding, 1..8, or 0/unset = auto by fish count (Lv 2+) */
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
  /** the player's own picture in the sideboard frame: a small WebP or JPEG data URL (none = the fish drawing) */
  photo?: string;
  /** the game was paused when last saved: reopening it stays paused and counts no time away */
  paused?: boolean;
  /** epoch ms when the current pause began: on resume, the tanks on the shelf skip that long too */
  pausedAt?: number;
  stats: { earned: number; fed: number; scrubbed: number };
  /** pet store tanks (generated on first visit) */
  store?: StoreTankSave[];
  /** multiplayer: gift / trade steps already applied to this save ("sent:<offer id>", "done:…", "got:…"), so a step
   *  the server reports again is never applied twice (see net/multiplayer.ts) */
  mpDone?: string[];
  /** multiplayer: your pets waiting "at the post office" (offered, not answered yet), kept here too so they come home
   *  even if the server forgets the offer (its database was reset) */
  mpOut?: { id: string; pet: FishSave; at: number }[];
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

export const SAVE_KEY = "splashscreen.save.v1";
const KEY = SAVE_KEY;
/** how many applied multiplayer steps a save remembers (`mpDone`). It must outlast the finished offers the server
 *  lists again for a cloud-sync catch-up (`/api/offers?all=1`: up to 200 offers, two steps each per side). */
export const MP_DONE_MAX = 1000;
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
    hidden: s.tanks[s.active]?.hidden,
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

// ---------------------------------------------------------------------------------------------------------------
// Sanitising: a save comes from localStorage or from a backup file the player loaded, which anyone could have edited
// or handed over. Everything is rebuilt from known keys with the right types and sane ranges before the game sees it,
// so a wrong type can't crash the game or end up as markup in the UI.
const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v: unknown, def: number, min = -1e9, max = 1e9) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def);
const int = (v: unknown, def: number, min = 0, max = 1e9) => Math.round(num(v, def, min, max));
const str = (v: unknown, def: string, max = 16) => (typeof v === "string" && v.trim() ? v.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, max) : def);
const nums = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((x): x is number => typeof x === "number" && Number.isFinite(x)).slice(0, max) : undefined);
const SIZES = Object.keys(TANK_SIZES);
const ITEM_KINDS = new Set(["plant", "decor"]);
const GEAR_IDS = new Set(CATALOG.filter((c) => c.kind === "gear" && !c.extraTank).map((c) => c.id));
const ITEM_IDS = new Set(CATALOG.filter((c) => ITEM_KINDS.has(c.kind)).map((c) => c.id));

export function cleanFish(f: unknown): FishSave | null {
  if (!isObj(f) || typeof f.species !== "string" || !Object.prototype.hasOwnProperty.call(SPECIES, f.species)) return null;
  const species = f.species as SpeciesId;
  const out: FishSave = {
    id: int(f.id, 0),
    species,
    variant: normalizeVariant(species, typeof f.variant === "string" ? f.variant : undefined),
    name: str(f.name, "Fishy"),
    hunger: num(f.hunger, 60, 0, 100),
    happiness: num(f.happiness, 70, 0, 100),
    health: num(f.health, 100, 0, 100),
    x: num(f.x, 0, -50, 50),
    y: num(f.y, 1, -50, 50),
    z: num(f.z, 0, -50, 50),
  };
  if (typeof f.seed === "number" && Number.isFinite(f.seed)) out.seed = f.seed;
  if (typeof f.grow === "number" && Number.isFinite(f.grow)) out.grow = num(f.grow, 1, 0.4, 1);
  if (f.bred === true) out.bred = true;
  if (f.sick === true) out.sick = true;
  if (f.dead === true) out.dead = true;
  if (typeof f.critical === "number" && f.critical > 0 && out.health <= 0) out.critical = num(f.critical, 0, 0, 240);
  return out;
}

function cleanItem(it: unknown): ItemSave | null {
  if (!isObj(it) || typeof it.id !== "string" || !ITEM_IDS.has(it.id)) return null;
  const out: ItemSave = { uid: int(it.uid, 0), id: it.id, x: num(it.x, 0, -50, 50), z: num(it.z, 0, -50, 50), rot: num(it.rot, 0, -100, 100) };
  if (it.up === true) out.up = true;
  if (typeof it.size === "number") out.size = num(it.size, 1, 0.2, 1.6);
  return out;
}

const list = <T>(v: unknown, f: (x: unknown) => T | null, max: number): T[] => (Array.isArray(v) ? v.slice(0, max).map(f).filter((x): x is T => x !== null) : []);

function cleanEnv(e: unknown): GameState["env"] | undefined {
  if (!isObj(e)) return undefined;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(e)) {
    const v = e[k];
    if (typeof v === "number") {
      if (Number.isFinite(v)) out[k] = v;
    } else if (typeof v === "boolean") out[k] = v;
    else if (k === "feederFood") out[k] = v === "pellet" ? "pellet" : "flake";
    else if (k === "lightSchedule") out[k] = v === "night" ? "night" : "day";
    else if (["waste", "wasteK", "algae", "food", "decay"].includes(k)) {
      const a = nums(v, 2000);
      if (a) out[k] = a;
    } else if (k === "shells") {
      out[k] = list(v, (x) => (isObj(x) && typeof x.s === "string" && Object.prototype.hasOwnProperty.call(SPECIES, x.s) ? { s: x.s as SpeciesId, v: normalizeVariant(x.s as SpeciesId, typeof x.v === "string" ? x.v : undefined), x: num(x.x, 0, -50, 50), z: num(x.z, 0, -50, 50), k: num(x.k, 1, 0.1, 5), r: num(x.r, 0, -100, 100) } : null), 100);
    }
  }
  return out as GameState["env"];
}

function cleanTank(t: unknown, i: number): TankSave | null {
  if (!isObj(t)) return null;
  const gearPos: Record<string, { x: number; z: number }> = {};
  if (isObj(t.gearPos)) for (const k of Object.keys(t.gearPos)) if (GEAR_IDS.has(k) || k === "bubbler" || k === "filter" || k === "heater" || k === "chiller" || k === "feeder") {
    const g = t.gearPos[k];
    if (isObj(g)) gearPos[k] = { x: num(g.x, 0, -50, 50), z: num(g.z, 0, -50, 50) };
  }
  return {
    name: str(t.name, `Tank ${i + 1}`),
    tank: (SIZES.includes(t.tank as string) ? t.tank : "medium") as TankSize,
    fish: list(t.fish, cleanFish, 100),
    items: list(t.items, cleanItem, 200),
    gear: Array.isArray(t.gear) ? [...new Set(t.gear.filter((g): g is string => typeof g === "string" && GEAR_IDS.has(g)))] : [],
    gearPos,
    gearV: typeof t.gearV === "number" ? int(t.gearV, 2, 0, 10) : undefined,
    env: cleanEnv(t.env) as GameState["env"],
    escaped: Array.isArray(t.escaped) ? cleanEscaped(t.escaped) : undefined,
    look: { background: str(isObj(t.look) ? t.look.background : "", "classic", 32), substrate: str(isObj(t.look) ? t.look.substrate : "", "sand", 32), frame: isObj(t.look) && t.look.frame === "glass" ? "glass" : isObj(t.look) && t.look.frame === "framed" ? "framed" : undefined },
    savedAt: num(t.savedAt, Date.now(), 0, Date.now()),
    hidden: t.hidden === true ? true : undefined,
  };
}

function cleanEscaped(a: unknown[]): GameState["escaped"] {
  const out: NonNullable<GameState["escaped"]> = [];
  for (const e of a.slice(0, 50)) {
    const f = isObj(e) ? cleanFish(e.s) : null;
    if (f && isObj(e)) out.push({ s: f, left: num(e.left, 60, 0, 1e5), x: num(e.x, 0, -50, 50), z: num(e.z, 0, -50, 50), face: num(e.face, 0, -100, 100) });
  }
  return out;
}

/** rebuild a parsed save (version 1 or 2) from known keys only. Returns null when it isn't a save at all. */
export function sanitizeSave(raw: unknown): any | null {
  if (!isObj(raw) || (raw.version !== 1 && raw.version !== 2)) return null;
  const out: Record<string, any> = {
    version: raw.version,
    active: int(raw.active, 0, 0, MAX_TANKS),
    cents: int(raw.cents, 500, 0, 1e9),
    medicine: int(raw.medicine, 1, 0, 9999),
    nextId: int(raw.nextId, 10, 0, 1e9),
    time: num(raw.time, 0, 0, 1e10),
    savedAt: num(raw.savedAt, Date.now(), 0, Date.now()),
    food: { flake: int(isObj(raw.food) ? raw.food.flake : 25, 25, 0, 9999), pellet: int(isObj(raw.food) ? raw.food.pellet : 3, 3, 0, 9999) },
    stats: { earned: int(isObj(raw.stats) ? raw.stats.earned : 0, 0), fed: int(isObj(raw.stats) ? raw.stats.fed : 0, 0), scrubbed: int(isObj(raw.stats) ? raw.stats.scrubbed : 0, 0) },
    look: { background: str(isObj(raw.look) ? raw.look.background : "", "classic", 32), substrate: str(isObj(raw.look) ? raw.look.substrate : "", "sand", 32), frame: isObj(raw.look) && raw.look.frame === "glass" ? "glass" : undefined, owned: isObj(raw.look) && Array.isArray(raw.look.owned) ? raw.look.owned.filter((x): x is string => typeof x === "string" && x.length < 40).slice(0, 200) : [] },
  };
  if (raw.conditioner !== undefined) out.conditioner = int(raw.conditioner, 0, 0, 9999);
  if (raw.paused === true) out.paused = true;
  if (out.paused && typeof raw.pausedAt === "number") out.pausedAt = num(raw.pausedAt, Date.now(), 0, Date.now());
  if (isPhoto(raw.photo)) out.photo = raw.photo;
  if (Array.isArray(raw.mpDone)) out.mpDone = raw.mpDone.filter((x): x is string => typeof x === "string" && x.length < 80).slice(-MP_DONE_MAX);
  if (Array.isArray(raw.mpOut)) {
    out.mpOut = list(raw.mpOut, (o) => {
      const pet = isObj(o) && typeof o.id === "string" && o.id.length < 80 ? cleanFish(o.pet) : null;
      return pet && isObj(o) ? { id: o.id as string, pet, at: num(o.at, 0, 0, 1e14) } : null;
    }, 50);
  }
  for (const k of ["checkinAt", "checkinFrom", "checkinTimer"]) if (typeof raw[k] === "number" && Number.isFinite(raw[k])) out[k] = raw[k];
  if (Array.isArray(raw.store)) {
    out.store = list(raw.store, (t) => (isObj(t) && typeof t.species === "string" && Object.prototype.hasOwnProperty.call(SPECIES, t.species) ? { species: t.species as SpeciesId, restockAt: num(t.restockAt, 0, 0, 1e14), fish: list(t.fish, (f) => (isObj(f) ? { variant: normalizeVariant(t.species as SpeciesId, typeof f.variant === "string" ? f.variant : undefined), seed: num(f.seed, 0) } : null), 50) } : null), 50);
  }
  if (raw.version === 2) {
    if (!Array.isArray(raw.tanks)) return null;
    out.tanks = raw.tanks.slice(0, MAX_TANKS).map(cleanTank).filter((t: TankSave | null): t is TankSave => t !== null);
    if (!out.tanks.length) return null;
  } else {
    // version 1: one tank, fields flat
    const t = cleanTank({ ...raw, name: "Tank 1" }, 0);
    if (!t) return null;
    Object.assign(out, { fish: t.fish, items: t.items, gear: t.gear, gearPos: t.gearPos, gearV: t.gearV, env: t.env, escaped: t.escaped, tank: raw.tank === undefined ? undefined : t.tank });
  }
  return out;
}

/** another player's tank (from the multiplayer server), cleaned like a save and filled in for viewing; null if it isn't one */
export function visitTank(raw: unknown, i: number): TankSave | null {
  const t = cleanTank(raw, i);
  if (!t) return null;
  fixTank(t, newTank(""));
  t.escaped = [];
  return t;
}

export function loadState(): GameState {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY);
    if (!raw) return defaultState();
    let s = sanitizeSave(JSON.parse(raw)) as GameState | null;
    if (!s) return defaultState();
    if (s.version === 1) s = fromV1(s);
    if (!Array.isArray(s.tanks) || !s.tanks.length) return defaultState();
    const d = defaultState();
    const dt = d.tanks[0];
    for (const t of s.tanks) fixTank(t, dt);
    s.active = Math.min(Math.max(0, s.active | 0), s.tanks.length - 1);
    // a game saved while paused stays paused; the tanks on the shelf skip the paused time when it resumes
    // (saves from before pausedAt counted the pause from the last save)
    if (s.paused) s.pausedAt = s.pausedAt ?? s.savedAt;
    else delete s.pausedAt;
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

/** The game resumed after a pause of `ms`: the tanks on the shelf skip it too, so it isn't counted as time away when
 *  you next switch to them (the running tank simply stood still). */
export function skipPausedTime(s: GameState, ms: number) {
  if (ms > 0) s.tanks.forEach((t, i) => i !== s.active && (t.savedAt += ms));
}

/** pack the running tank, make tank `i` the active one and save. main.ts's swapTank then rebuilds the scene for it. */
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

/** the saved game exactly as stored (null when there is none yet) */
export function storedSave(): string | null {
  try {
    return localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY);
  } catch {
    return null;
  }
}

/** store a saved game's text as it is (cloud sync: an already sanitised copy from another device) */
export function putSave(text: string): boolean {
  try {
    localStorage.setItem(KEY, text);
    return true;
  } catch {
    return false;
  }
}

/** A short summary of a saved game, to tell two copies apart (cloud sync asks which one to keep). Null if it isn't one. */
export function saveSummary(raw: string): { cents: number; pets: number; tanks: number; savedAt: number } | null {
  let s: any;
  try {
    s = sanitizeSave(JSON.parse(raw));
  } catch {
    return null;
  }
  if (!s) return null;
  const tanks: TankSave[] = s.version === 2 ? s.tanks : [{ fish: s.fish } as TankSave];
  return { cents: s.cents, pets: tanks.reduce((n, t) => n + t.fish.filter((f) => !f.dead).length, 0), tanks: tanks.length, savedAt: s.savedAt };
}

/** check imported text is a saved game and store it; returns an error message, or null when it worked */
export function importSave(raw: string): string | null {
  let parsed: unknown;
  try {
    if (raw.length > 5_000_000) return "That file is too big to be saved game data";
    parsed = JSON.parse(raw.trim());
  } catch {
    return "That file isn't saved game data";
  }
  const s = sanitizeSave(parsed);
  if (!s) return "That file isn't saved game data";
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    return "Couldn't store the data";
  }
  return null;
}
