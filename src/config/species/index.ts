// The species registry: every pet the game knows, plus helpers that work for any species' looks.
//
// Adding a pet: write its data file (fish/, shrimp/ or snails/), add its id to SpeciesId in types.ts and list it
// below. TypeScript then points at what else is missing (a model in src/models, and, if it behaves differently
// from its kind, a class in src/entities/pets/species). See "Adding a new pet" in wiki.md.
import type { LookCodec, SpeciesDef, SpeciesId } from "./types";
import { BETTA_BANDS, BETTA_PATTERNS, BETTA_TAILS, bettaVariant, colorsFor, parseBetta, type BettaLook } from "./fish/betta";
import { GUPPY_COLORS, GUPPY_PATTERNS, GUPPY_TAILS, guppyVariant, parseGuppy, type GuppyLook } from "./fish/guppy";
import { CRAYFISH_COLORS, CRAYFISH_PATTERNS } from "./crabs/crayfish";
import { pickWeighted } from "./util";
export { mixedTank, stressFrom } from "./interactions";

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
import { angel } from "./fish/angelfish";
import { arowana } from "./fish/arowana";
import { piranha } from "./fish/piranha";
import { bala } from "./fish/balaShark";
import { flowerhorn } from "./fish/flowerhorn";
import { muskTurtle } from "./fish/muskTurtle";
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
  betta, guppy, tetra, glofish, barb, goldfish, kuhli, dwarf, axolotl, musk: muskTurtle, silver, angel, arowana, piranha, bala, flowerhorn,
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

/** One pickable part of a pet's look (debug spawner): e.g. a betta's tail, pattern or colour. */
export interface LookPart {
  key: string;
  label: string;
  value: string;
  options: { id: string; name: string }[];
}

/**
 * The parts a look is built from, for a picker: bettas, guppies and crayfish by part, every other species as one list
 * of its variants (none if it has only one look). Options can depend on other parts (a betta's colours on its pattern).
 */
export function lookParts(species: SpeciesId, variant: string): LookPart[] {
  const opts = (xs: readonly { id: string; name: string }[]) => xs.map((x) => ({ id: x.id, name: x.name }));
  if (species === "betta") {
    const l = parseBetta(variant);
    const parts: LookPart[] = [
      { key: "tail", label: "Tail", value: l.tail, options: opts(BETTA_TAILS) },
      { key: "pattern", label: "Pattern", value: l.pattern, options: opts(BETTA_PATTERNS) },
    ];
    const colors = colorsFor(l.pattern);
    if (colors.length) parts.push({ key: "color", label: "Colour", value: l.color, options: opts(colors) });
    if (l.pattern === "butterfly") parts.push({ key: "band", label: "Fin band", value: l.band ?? "white", options: opts(BETTA_BANDS) });
    return parts;
  }
  if (species === "guppy") {
    const l = parseGuppy(variant);
    return [
      { key: "tail", label: "Tail", value: l.tail, options: opts(GUPPY_TAILS) },
      { key: "pattern", label: "Pattern", value: l.pattern, options: opts(GUPPY_PATTERNS) },
      { key: "color", label: "Colour", value: l.color, options: opts(GUPPY_COLORS) },
    ];
  }
  if (species === "crayfish") {
    const [c, p] = normalizeVariant(species, variant).split("-");
    return [
      { key: "color", label: "Colour", value: c, options: opts(CRAYFISH_COLORS) },
      { key: "pattern", label: "Pattern", value: p, options: opts(CRAYFISH_PATTERNS) },
    ];
  }
  const vs = SPECIES[species].variants;
  return vs.length > 1 ? [{ key: "look", label: "Look", value: normalizeVariant(species, variant), options: opts(vs) }] : [];
}

/** The variant with one part changed (other parts kept where they still fit). */
export function withLookPart(species: SpeciesId, variant: string, key: string, id: string): string {
  return normalizeVariant(species, rawWithPart(species, variant, key, id));
}
function rawWithPart(species: SpeciesId, variant: string, key: string, id: string): string {
  if (species === "betta") return bettaVariant({ ...parseBetta(variant), [key]: id } as BettaLook);
  if (species === "guppy") return guppyVariant({ ...parseGuppy(variant), [key]: id } as GuppyLook);
  if (species === "crayfish") {
    const [c, p] = normalizeVariant(species, variant).split("-");
    return key === "color" ? `${id}-${p}` : `${c}-${id}`;
  }
  return normalizeVariant(species, id);
}

export type * from "./types";
export { pickWeighted, pickOne, randomSeed, BASE_FISH_SCALE, sizeFromSeed } from "./util";
export * from "./fish/betta";
export * from "./fish/guppy";
export { DWARF_COLORS, DWARF_PATTERNS } from "./fish/dwarfFrog";
export { GLOFISH_COLORS } from "./fish/glofish";
export { CRAYFISH_COLORS, CRAYFISH_PATTERNS } from "./crabs/crayfish";
export { AXOLOTL_COLORS } from "./fish/axolotl";
