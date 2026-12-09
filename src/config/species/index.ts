// The species registry: every pet the game knows, plus helpers that work for any species' looks.
//
// Adding a pet: write its data file (fish/, shrimp/ or snails/), add its id to SpeciesId in types.ts and list it
// below. TypeScript then points at what else is missing (a model in src/models, and, if it behaves differently
// from its kind, a class in src/entities/pets/species). See "Adding a new pet" in wiki.md.
import type { LookCodec, SpeciesDef, SpeciesId } from "./types";
import { pickWeighted } from "./util";

import { betta } from "./fish/betta";
import { guppy } from "./fish/guppy";
import { tetra } from "./fish/tetra";
import { glofish } from "./fish/glofish";
import { barb } from "./fish/tigerBarb";
import { axolotl } from "./fish/axolotl";
import { goldfish } from "./fish/goldfish";
import { kuhli } from "./fish/kuhli";
import { dwarf } from "./fish/dwarfFrog";
import { silver } from "./fish/silverDollar";
import { cherry } from "./shrimp/cherry";
import { amano } from "./shrimp/amano";
import { bamboo } from "./shrimp/bamboo";
import { vampire } from "./shrimp/vampire";
import { ghost } from "./shrimp/ghost";
import { crystal } from "./shrimp/crystal";
import { pompom } from "./crabs/pompom";
import { panther } from "./crabs/panther";
import { crayfish } from "./crabs/crayfish";
import { nerite } from "./snails/nerite";
import { mystery } from "./snails/mystery";
import { ramshorn } from "./snails/ramshorn";
import { mts } from "./snails/trumpet";
import { assassin } from "./snails/assassin";
import { pond } from "./snails/pond";

/** Every species, in store / menu order. */
export const SPECIES: Record<SpeciesId, SpeciesDef> = {
  betta, guppy, tetra, glofish, barb, goldfish, kuhli, dwarf, axolotl, silver,
  // freshwater shrimp
  cherry, amano, bamboo, vampire, ghost, crystal,
  // snails
  nerite, mystery, ramshorn, mts, assassin, pond,
  // crabs and crayfish
  pompom, panther, crayfish,
};

export const SPECIES_IDS = Object.keys(SPECIES) as SpeciesId[];

/** The look codec for species with a fixed variant list. */
function listLook(sp: SpeciesDef): LookCodec {
  const find = (v: string | undefined) => sp.variants.find((x) => x.id === v) ?? sp.variants[0];
  return {
    normalize: (v) => find(v).id,
    name: (v) => find(v).name,
    random: () => pickWeighted(sp.variants.map((v) => [v.id, v.weight ?? 3] as [string, number])),
    facts: () => sp.facts ?? [sp.blurb],
    extra: (v) => sp.variants.find((x) => x.id === v)?.extra ?? 0,
  };
}
const LOOKS = Object.fromEntries(SPECIES_IDS.map((id) => [id, SPECIES[id].look ?? listLook(SPECIES[id])])) as Record<SpeciesId, LookCodec>;

/** How a species' looks are read, named, priced and picked. */
export const lookOf = (species: SpeciesId) => LOOKS[species];

/** Normalize a saved variant id for a species. */
export const normalizeVariant = (species: SpeciesId, variant: string | undefined) => LOOKS[species].normalize(variant);

/** Display name of a pet's look, e.g. "Blue Butterfly Delta" or "Neon". */
export const variantName = (species: SpeciesId, variant: string | undefined) => LOOKS[species].name(variant);

/** Full name of a pet: "Blue Dream Cherry Shrimp", "Red Halfmoon Betta", or just "Neon Tetra". */
export function petTitle(species: SpeciesId, variant: string | undefined) {
  const sp = SPECIES[species];
  return sp.look || sp.variants.length > 1 ? `${variantName(species, variant)} ${sp.name}` : sp.name;
}

/** A few facts about one pet's look for the store card. */
export const lookFacts = (species: SpeciesId, variant: string) => LOOKS[species].facts(variant);

/** A random look for a store pet (rarer looks turn up less often). */
export const randomVariant = (species: SpeciesId) => LOOKS[species].random();

/** Store price of one pet: species price plus a little extra for rare looks. */
export const stockPrice = (species: SpeciesId, variant: string) => SPECIES[species].price + LOOKS[species].extra(variant);

export type * from "./types";
export { pickWeighted, pickOne, randomSeed, BASE_FISH_SCALE, sizeFromSeed } from "./util";
export * from "./fish/betta";
export * from "./fish/guppy";
export { DWARF_COLORS, DWARF_PATTERNS } from "./fish/dwarfFrog";
export { GLOFISH_COLORS } from "./fish/glofish";
export { CRAYFISH_COLORS, CRAYFISH_PATTERNS } from "./crabs/crayfish";
export { AXOLOTL_COLORS } from "./fish/axolotl";
