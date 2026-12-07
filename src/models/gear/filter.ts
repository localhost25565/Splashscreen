// Filter: hang-on box at the back of the tank. Bigger with a colored intake strip per level
// (1 = grey, 2 = blue, 3 = green). Built from the top down (origin = top of the box).
import { BoxGeometry, BufferGeometry } from "three";
import { lerpHex, merge, paint } from "../geo";

const SIZE = { 1: 0.9, 2: 1.1, 3: 1.3 } as const;
const STRIP = { 1: 0xb0b8c0, 2: 0x7fc8ff, 3: 0x7de0a0 } as const;

export function filter(level: 1 | 2 | 3): BufferGeometry {
  const big = SIZE[level];
  return merge([
    paint(new BoxGeometry(0.7 * big, 1.2 * big, 0.45), (_x, y, _z, o) => lerpHex(0x34424e, 0x6c8494, y + 0.6, o)).translate(0, -0.6 * big, 0),
    paint(new BoxGeometry(0.5 * big, 0.08, 0.3), (_x, _y, _z, o) => o.setHex(STRIP[level])).translate(0, -0.25 * big, 0.2),
  ]);
}
