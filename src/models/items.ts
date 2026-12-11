// Plant / decor / gear model registry. Each model lives in its own file:
//   plants/  ribbonGrass · fernStem · swordPlant · javaMoss · anubias · duckweed
//   decor/   pebbleRocks · stoneArch · castle · driftwood · treasureChest · shipwreck · clayPot · sunkenStatue · baskingPlatform · pirateShip · pineappleHouse · blackSeiryu
//   gear/    bubbler · heater · chiller · filter · light · feeder
// Every model is deterministic (same shape every time): smooth-shaded vertex colors, no textures.
import type { BufferGeometry } from "three";
import { baskingPlatform } from "./decor/baskingPlatform";
import { blackSeiryu } from "./decor/blackSeiryu";
import { castle } from "./decor/castle";
import { clayPot } from "./decor/clayPot";
import { driftwood } from "./decor/driftwood";
import { pebbleRocks } from "./decor/pebbleRocks";
import { pineappleHouse } from "./decor/pineappleHouse";
import { pirateShip } from "./decor/pirateShip";
import { shipwreck } from "./decor/shipwreck";
import { stoneArch } from "./decor/stoneArch";
import { sunkenStatue } from "./decor/sunkenStatue";
import { treasureChest } from "./decor/treasureChest";
import { bubbler } from "./gear/bubbler";
import { chiller } from "./gear/chiller";
import { feeder } from "./gear/feeder";
import { filter } from "./gear/filter";
import { heater } from "./gear/heater";
import { lid } from "./gear/lid";
import { light } from "./gear/light";
import { tankKit } from "./gear/tankKit";
import { anubias } from "./plants/anubias";
import { duckweed } from "./plants/duckweed";
import { fernStem } from "./plants/fernStem";
import { javaMoss } from "./plants/javaMoss";
import { ribbonGrass } from "./plants/ribbonGrass";
import { swordPlant } from "./plants/swordPlant";

type Builder = () => BufferGeometry;

/** keyed by catalog id (see config/catalog.ts CATALOG) */
export const PLANT_MODELS: Record<string, Builder> = {
  grass: ribbonGrass,
  fern: fernStem,
  sword: swordPlant,
  moss: javaMoss,
  anubias,
  duckweed,
};

export const DECOR_MODELS: Record<string, Builder> = {
  rocks: pebbleRocks,
  arch: stoneArch,
  castle,
  wood: driftwood,
  chest: treasureChest,
  wreck: shipwreck,
  pot: clayPot,
  statue: sunkenStatue,
  basking: baskingPlatform,
  pirate: pirateShip,
  pineapple: pineappleHouse,
  seiryu: blackSeiryu,
};

export const GEAR_MODELS: Record<string, Builder> = {
  bubbler,
  heater,
  chiller,
  light: () => light(1),
  light2: () => light(2),
  light3: () => light(3),
  feeder,
  feeder2: feeder,
  feeder3: feeder,
  lid,
  tankS: () => tankKit(3, 2.2, 1.8),
  tankM: () => tankKit(4, 2.6, 2.2),
  tankL: () => tankKit(5.4, 3, 2.6),
  tankExtra: () => tankKit(2.2, 1.9, 1.5),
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
