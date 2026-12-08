// Fern Stem: three thin stems of different heights, each with six pairs of small leaves.
import { BufferGeometry, CylinderGeometry } from "three";
import { merge, paint } from "../geo";
import { broadLeaf } from "./kit";

export function fernStem(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (let s = 0; s < 3; s++) {
    const sx = (s - 1) * 0.18, sz = (s % 2) * 0.12 - 0.06;
    const h = 1.8 + s * 0.35;
    parts.push(paint(new CylinderGeometry(0.02, 0.03, h, 5, 1), (_x, _y, _z, o) => o.setHex(0x3d7a35), true).translate(sx, h / 2, sz));
    const pairs = 6;
    for (let k = 1; k <= pairs; k++) {
      const y = (k / (pairs + 0.5)) * h;
      const len = 0.42 - k * 0.035;
      for (const side of [1, -1]) {
        const leaf = broadLeaf(len, 0.1, len * 0.4, 0x3f9a43, 0xb4ec7a);
        leaf.rotateZ(-1.0);
        leaf.rotateY((side > 0 ? 0 : Math.PI) + k * 0.7 + s);
        leaf.translate(sx, y, sz);
        parts.push(leaf);
      }
    }
  }
  return merge(parts);
}
