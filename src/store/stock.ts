// Pet store stock: which fish are waiting in each store tank, deliveries, and sell-outs.
// Every store fish is an individual (bettas get a random tail / pattern / color / band
// and their own pattern seed), so what you see in the tank is exactly what you buy.
import { SPECIES, STORE, STORE_SECTIONS, randomSeed, randomVariant, sectionOf, type SpeciesId, type StoreSection } from "../config";
import type { GameState, StockFish, StoreTankSave } from "../save";

const MIN = 60_000;
const SPECIES_ORDER = Object.keys(SPECIES) as SpeciesId[];

function newFish(species: SpeciesId): StockFish {
  return { variant: randomVariant(species), seed: randomSeed() };
}

/** A delivery tops the tank up: each fish already there may have sold, the rest stay (same objects, so they don't pop). */
function delivery(species: SpeciesId, current: StockFish[], allowEmpty: boolean): StockFish[] {
  const kept = current.filter(() => Math.random() >= STORE.soldChance);
  if (!kept.length && allowEmpty && Math.random() < STORE.outOfStockChance) return []; // the truck didn't bring any
  const [lo, hi] = STORE.stock[species];
  // rare species: most deliveries don't bring any
  const rare = SPECIES[species].rare;
  if (rare !== undefined && Math.random() >= rare) return kept.slice(0, hi);
  const n = lo + Math.floor(Math.random() * (hi - lo + 1));
  const out = kept.slice(0, hi);
  while (out.length < n) out.push(newFish(species));
  return out;
}

function restock(t: StoreTankSave, now: number, allowEmpty = true) {
  t.fish = delivery(t.species, t.fish, allowEmpty);
  const rare = SPECIES[t.species].rare !== undefined;
  t.restockAt = now + (t.fish.length || rare ? STORE.restockMinutes : STORE.emptyRestockMinutes) * MIN;
}

/** Make sure every species has a store tank and deliveries are up to date. Returns true if anything changed. */
export function refreshStock(state: GameState, now = Date.now(), hold?: SpeciesId): boolean {
  let changed = false;
  state.store ??= [];
  for (const sp of SPECIES_ORDER) {
    let t = state.store.find((x) => x.species === sp);
    const first = !t;
    if (!t) {
      t = { species: sp, fish: [], restockAt: 0 };
      state.store.push(t);
    }
    // `hold`: the player is looking at a fish in this tank, so the delivery waits a moment
    if (now >= t.restockAt && sp !== hold) {
      // first visit: every tank starts stocked
      restock(t, now, !first);
      changed = true;
    }
  }
  state.store.sort((a, b) => SPECIES_ORDER.indexOf(a.species) - SPECIES_ORDER.indexOf(b.species));
  return changed;
}

// ------------------------------------------------------------ shelf lineup
// Each shelf shows at most STORE.maxPerShelf tanks in a shuffled order that changes every STORE.rotateMinutes. A section
// with more species than fit shows a window of them that slides along a fixed shuffled order, so every species keeps
// coming back. It all follows from the clock, so the lineup needs no saving and is the same after a reload.

export interface Shelf {
  id: StoreSection;
  name: string;
  /** the tanks on this shelf, left to right */
  species: SpeciesId[];
}

/** which rotation we're in (changes every STORE.rotateMinutes) */
export const lineupEpoch = (now = Date.now()) => Math.floor(now / (STORE.rotateMinutes * MIN));

/** small seeded random generator (mulberry32), so a lineup is the same for the same epoch */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffled<T>(list: T[], seed: number): T[] {
  const out = list.slice(), r = seeded(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The shelves, top to bottom, with the species each one shows right now (empty sections get no shelf). */
export function shelfLineup(now = Date.now()): Shelf[] {
  const epoch = lineupEpoch(now), max = STORE.maxPerShelf;
  return STORE_SECTIONS.map((sec, si) => {
    const all = SPECIES_ORDER.filter((id) => sectionOf(id) === sec.id);
    // a fixed cycle order per section; a full shelf shows the next `max` of it each rotation
    const cycle = shuffled(all, 7919 + si * 101);
    let window = cycle;
    if (cycle.length > max) {
      const start = (epoch * max) % cycle.length;
      window = Array.from({ length: max }, (_, k) => cycle[(start + k) % cycle.length]);
    }
    return { id: sec.id, name: sec.name, species: shuffled(window, epoch * 31 + si) };
  }).filter((s) => s.species.length);
}

/** Remove a bought fish; a sold-out tank gets its next delivery sooner. */
export function takeFromStock(state: GameState, species: SpeciesId, seed: number, now = Date.now()) {
  const t = state.store?.find((x) => x.species === species);
  if (!t) return;
  const i = t.fish.findIndex((f) => f.seed === seed);
  if (i >= 0) t.fish.splice(i, 1);
  if (t.fish.length === 0) t.restockAt = Math.min(t.restockAt, now + STORE.emptyRestockMinutes * MIN);
}
