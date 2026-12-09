// Black Seiryu Stone: a craggy cluster of dark charcoal rock, crossed by thin white calcite veins.
import { BufferGeometry, Color } from "three";
import { lerpHex, merge, paint } from "../geo";
import { rock } from "./kit";

/** One tall angular stone: dark base to slate top, with diagonal white veins. */
function stone(seed: number, r: number, sx: number, sy: number, sz: number, tilt: number, vein: number) {
  const g = rock(seed, r, sx, sy, sz, 0x1a1c20, 0x4a4f57);
  return paint(g, (x, y, z, o: Color) => {
    lerpHex(0x1a1c20, 0x4a4f57, (y / (r * sy) + 1) * 0.5, o);
    // thin bands of calcite: where a skewed wave sits near zero
    const w = Math.abs(Math.sin((x * 1.6 + y * 2.4 + z * 0.9) * (3 + vein) + seed));
    if (w < 0.07) o.lerp(_white.setHex(0xe9e6df), 0.85 * (1 - w / 0.07));
    return o;
  }).rotateZ(tilt);
}
const _white = new Color();

export function blackSeiryu(): BufferGeometry {
  return merge([
    stone(31, 0.38, 0.9, 1.7, 0.8, 0.05, 0.4).translate(0, 0.5, 0),
    stone(37, 0.28, 0.9, 1.5, 0.85, -0.18, 0.9).translate(-0.5, 0.34, 0.15),
    stone(41, 0.24, 1, 1.2, 0.9, 0.22, 0.2).translate(0.5, 0.25, 0.1),
    stone(43, 0.16, 1.1, 0.9, 1, 0.1, 0.6).translate(0.12, 0.11, 0.42),
  ]);
}
