// How the pet store's tanks are stocked. Times are real minutes.
import { SPECIES, SPECIES_IDS, type SpeciesId, type StoreSection } from "./species";

/** The store's shelves, top to bottom: one row of tanks per section. */
export const STORE_SECTIONS: { id: StoreSection; name: string }[] = [
  { id: "fish", name: "Fish" },
  { id: "invertebrates", name: "Invertebrates" },
  { id: "amphibians", name: "Amphibians & Reptiles" },
];

/** The shelf a species is sold on. */
export const sectionOf = (id: SpeciesId): StoreSection => SPECIES[id].section ?? (SPECIES[id].kind === "fish" ? "fish" : "invertebrates");

export const STORE = {
  /** tanks get a fresh batch of fish this often */
  restockMinutes: 8,
  /** chance each unsold fish was "sold" while the delivery was away (the rest stay, and the tank is topped up) */
  soldChance: 0.4,
  /** chance a tank is out of stock after a delivery (only when every fish sold)… */
  outOfStockChance: 0.2,
  /** …and how soon an empty / sold-out tank gets its next delivery */
  emptyRestockMinutes: 3,
  /** most tanks on one shelf; a section with more species shows them in turns */
  maxPerShelf: 8,
  /** how often the shelves are reshuffled (and the next species on a full shelf rotate in) */
  rotateMinutes: 20,
  /** pets per tank [min, max], from each species' `stock` */
  stock: Object.fromEntries(SPECIES_IDS.map((id) => [id, SPECIES[id].stock])) as Record<SpeciesId, [number, number]>,
};
