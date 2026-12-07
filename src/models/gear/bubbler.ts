// Air Bubbler: a round air stone on the gravel with a thin air line running up to the lid.
import { BufferGeometry, CylinderGeometry } from "three";
import { lerpHex, merge, paint } from "../geo";

export function bubbler(lineH = 4.4): BufferGeometry {
  return merge([
    paint(new CylinderGeometry(0.22, 0.26, 0.16, 14), (_x, y, _z, o) => lerpHex(0x5f7d8f, 0x9ab8c6, y + 0.5, o), true).translate(0, 0.08, 0),
    paint(new CylinderGeometry(0.025, 0.025, lineH, 6), (_x, _y, _z, o) => o.setHex(0xd7f0f6), true).translate(0.18, lineH / 2 + 0.1, -0.2),
  ]);
}
