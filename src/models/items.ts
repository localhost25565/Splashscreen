// Plant / decor / gear model registry. Each model lives in its own file:
//   plants/  ribbonGrass · fernStem · swordPlant
//   decor/   pebbleRocks · stoneArch · castle · driftwood
//   gear/    bubbler · heater · chiller · filter
// Every model is deterministic (same shape every time): smooth-shaded vertex colors, no textures.
import type * as THREE from "three";
import { castle } from "./decor/castle";
import { driftwood } from "./decor/driftwood";
import { pebbleRocks } from "./decor/pebbleRocks";
import { stoneArch } from "./decor/stoneArch";
import { bubbler } from "./gear/bubbler";
import { chiller } from "./gear/chiller";
import { filter } from "./gear/filter";
import { heater } from "./gear/heater";
import { fernStem } from "./plants/fernStem";
import { ribbonGrass } from "./plants/ribbonGrass";
import { swordPlant } from "./plants/swordPlant";

type Builder = () => THREE.BufferGeometry;

/** keyed by catalog id (see config.ts CATALOG) */
export const PLANT_MODELS: Record<string, Builder> = {
  grass: ribbonGrass,
  fern: fernStem,
  sword: swordPlant,
};

export const DECOR_MODELS: Record<string, Builder> = {
  rocks: pebbleRocks,
  arch: stoneArch,
  castle,
  wood: driftwood,
};

export const GEAR_MODELS: Record<string, Builder> = {
  bubbler,
  heater,
  chiller,
  filter1: () => filter(1),
  filter2: () => filter(2),
  filter3: () => filter(3),
};

function build(table: Record<string, Builder>, kind: string, id: string) {
  const b = table[id];
  if (!b) throw new Error(`No ${kind} model for "${id}"`);
  return b();
}

export const plantGeometry = (id: string) => build(PLANT_MODELS, "plant", id);
export const decorGeometry = (id: string) => build(DECOR_MODELS, "decor", id);
export const gearGeometry = (id: string) => build(GEAR_MODELS, "gear", id);
