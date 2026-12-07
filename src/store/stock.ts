// Pet store stock: which fish are waiting in each store tank, deliveries, and sell-outs.
// Every store fish is an individual (bettas get a random tail / pattern / color / band
// and their own pattern seed), so what you see in the tank is exactly what you buy.
import { SPECIES, STORE, randomBettaVariant, randomSeed, type SpeciesId } from "../config";
import type { GameState, StockFish, StoreTankSave } from "../save";

const MIN = 60_000;
const SPECIES_ORDER = Object.keys(SPECIES) as SpeciesId[];

function newFish(species: SpeciesId): StockFish {
  return { variant: species === "betta" ? randomBettaVariant() : SPECIES[species].variants[0].id, seed: randomSeed() };
}

/** A delivery tops the tank up: each fish already there may have sold, the rest stay (same objects, so they don't pop). */
function delivery(species: SpeciesId, current: StockFish[], allowEmpty: boolean): StockFish[] {
  const kept = current.filter(() => Math.random() >= STORE.soldChance);
  if (!kept.length && allowEmpty && Math.random() < STORE.outOfStockChance) return []; // the truck didn't bring any
  const [lo, hi] = STORE.stock[species];
  const n = lo + Math.floor(Math.random() * (hi - lo + 1));
  const out = kept.slice(0, hi);
  while (out.length < n) out.push(newFish(species));
  return out;
}

function restock(t: StoreTankSave, now: number, allowEmpty = true) {
  t.fish = delivery(t.species, t.fish, allowEmpty);
  t.restockAt = now + (t.fish.length ? STORE.restockMinutes : STORE.emptyRestockMinutes) * MIN;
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
      // first visit: the betta tank (the star of the shop) is always stocked
      restock(t, now, !(first && sp === "betta"));
      changed = true;
    }
  }
  state.store.sort((a, b) => SPECIES_ORDER.indexOf(a.species) - SPECIES_ORDER.indexOf(b.species));
  return changed;
}

/** Remove a bought fish; a sold-out tank gets its next delivery sooner. */
export function takeFromStock(state: GameState, species: SpeciesId, seed: number, now = Date.now()) {
  const t = state.store?.find((x) => x.species === species);
  if (!t) return;
  const i = t.fish.findIndex((f) => f.seed === seed);
  if (i >= 0) t.fish.splice(i, 1);
  if (t.fish.length === 0) t.restockAt = Math.min(t.restockAt, now + STORE.emptyRestockMinutes * MIN);
}
