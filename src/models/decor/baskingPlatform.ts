// Basking Platform: a stack of smooth stones with a gentle stepped ramp up to a broad, flat, sun-warmed slab where a
// turtle can haul out to rest. Mossy at the foot, pale and dry on top.
import { type Color, SphereGeometry, type BufferGeometry } from "three";
import { lerpHex, merge, paint } from "../geo";
import { rock } from "./kit";

export function baskingPlatform(): BufferGeometry {
  const stone = 0x5f6c66, stoneLight = 0xb2bcb4;
  return merge([
    // the ramp: three low steps leading up from the gravel (they overlap each other and the base of the pillar)
    rock(21, 0.4, 1.3, 0.7, 1.1, 0x4d6a45, 0x9ab08a).translate(-1.2, 0.17, 0.08), // mossy foot
    rock(23, 0.45, 1.25, 1.0, 1.15, stone, stoneLight).translate(-0.75, 0.33, 0),
    rock(24, 0.46, 1.2, 1.3, 1.1, stone, stoneLight).translate(-0.3, 0.5, 0.05),
    // two chunky stones that hold the slab up: wide at the foot, tapering to the top
    rock(27, 0.55, 1.1, 1.4, 1.1, 0x56635d, stoneLight).translate(0.35, 0.7, -0.12),
    rock(29, 0.42, 1.1, 1.5, 1, stone, stoneLight).translate(0.85, 0.55, 0.22),
    // the basking slab: a smooth, thick, rounded disc whose underside sits down into the stones so nothing floats
    paint(new SphereGeometry(1, 32, 16).scale(1.3, 0.22, 0.9).translate(0.3, 1.5, 0), (_x: number, y: number, _z: number, o: Color) => lerpHex(0x8f8670, 0xeadfc4, (y - 1.28) / 0.44, o), true),
    // a little moss creeping over the slab's rim
    rock(33, 0.15, 1.4, 0.55, 1, 0x4d7a3a, 0x86b05a).translate(-0.5, 1.68, 0.38),
  ]);
}
