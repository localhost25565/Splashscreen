// Pets: every animal in the tank, and the one place they are made.
//
//   Pet (pet.ts)               stats, saving, model, swimming physics, death        - every pet
//   ├─ Fish (fish.ts)          free-swimming AI: food, begging, schooling, sleep…   - kind "fish"
//   │   └─ species/*.ts        Betta, Guppy, Tetra, SilverDollar, Goldfish, DwarfFrog
//   └─ Critter (critter.ts)    crawling on gravel and glass, short swims
//       ├─ Shrimp (shrimp.ts)  - kind "shrimp"
//       └─ Snail (snail.ts)    - kind "snail"
//
// A species without its own class uses its kind's class (the kuhli loach is a plain Fish). To give a species
// its own habits, extend its kind's class in species/ and list it in SPECIES_CLASSES below.
import { SPECIES, type PetKind, type SpeciesId } from "../../config";
import type { FishSave } from "../../save";
import type { Pet } from "./pet";
import { Fish } from "./fish";
import { Shrimp } from "./shrimp";
import { Snail } from "./snail";
import { Betta } from "./species/betta";
import { Guppy } from "./species/guppy";
import { Tetra } from "./species/tetra";
import { SilverDollar } from "./species/silverDollar";
import { Goldfish } from "./species/goldfish";
import { DwarfFrog } from "./species/dwarfFrog";
import { Axolotl } from "./species/axolotl";
import { MuskTurtle } from "./species/muskTurtle";

type PetClass = new (s: FishSave) => Pet;

/** The class for each kind of pet. Add a kind to PetKind and TypeScript asks for its class here. */
const KIND_CLASSES: Record<PetKind, PetClass> = {
  fish: Fish,
  shrimp: Shrimp,
  snail: Snail,
};

/** Species with habits of their own. */
const SPECIES_CLASSES: Partial<Record<SpeciesId, PetClass>> = {
  betta: Betta,
  guppy: Guppy,
  tetra: Tetra,
  glofish: Tetra,
  silver: SilverDollar,
  goldfish: Goldfish,
  dwarf: DwarfFrog,
  axolotl: Axolotl,
  musk: MuskTurtle,
};

/** Make a pet from its saved data, as the right class, placed in the tank. */
export function createPet(s: FishSave): Pet {
  const Cls = SPECIES_CLASSES[s.species] ?? KIND_CLASSES[SPECIES[s.species].kind];
  const pet = new Cls(s);
  pet.init(s);
  return pet;
}

export { Pet, type Remains } from "./pet";
export { Fish } from "./fish";
export { Critter, type CrawlMode } from "./critter";
export { Shrimp } from "./shrimp";
export { Snail } from "./snail";
export * from "./world";
