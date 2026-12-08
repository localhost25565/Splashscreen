// Pebble Rocks: a cozy pile of three grey stones and one sandy pebble.
import type { BufferGeometry } from "three";
import { merge } from "../geo";
import { rock } from "./kit";

export function pebbleRocks(): BufferGeometry {
  return merge([
    rock(3, 0.42, 1.2, 0.8, 1).translate(0, 0.18, 0),
    rock(5, 0.3, 1.1, 0.9, 1.2).translate(0.5, 0.12, 0.15),
    rock(9, 0.22, 1, 0.8, 1).translate(-0.42, 0.08, 0.25),
    rock(13, 0.16, 1, 0.9, 1, 0x8a7d70, 0xd4c7b5).translate(0.15, 0.05, 0.45),
  ]);
}
