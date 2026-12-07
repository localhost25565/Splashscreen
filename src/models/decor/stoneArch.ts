// Stone Arch: a half-torus of sandstone on two boulder feet, with a pebble on top.
import { BufferGeometry, TorusGeometry } from "three";
import { lerpHex, merge, paint } from "../geo";
import { rock, weld } from "./kit";

export function stoneArch(): BufferGeometry {
  const arch = paint(weld(new TorusGeometry(0.75, 0.2, 8, 18, Math.PI)), (_x, y, _z, o) => lerpHex(0x7c6a5a, 0xc9b39a, y / 0.95, o), true);
  return merge([
    arch,
    rock(17, 0.3, 1.1, 0.7, 1, 0x7c6a5a, 0xb9a28a).translate(-0.78, 0.06, 0),
    rock(19, 0.3, 1.1, 0.7, 1, 0x7c6a5a, 0xb9a28a).translate(0.78, 0.06, 0),
    rock(23, 0.15, 1, 0.8, 1, 0x7c6a5a, 0xb9a28a).translate(0.25, 0.97, 0.08),
  ]);
}
