// Anubias: a tuft of thick, dark, oval leaves on short stems.
import { BufferGeometry, CircleGeometry, LineCurve3, TubeGeometry, Vector3 } from "three";
import { lerpHex, merge, paint } from "../geo";

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

export function anubias(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const reach = 0.28 + (i % 3) * 0.1;
    const rise = 0.5 + (i % 2) * 0.22 + (i % 3) * 0.06;
    const stem = new TubeGeometry(new LineCurve3(v(0, 0, 0), v(reach, rise, 0)), 1, 0.022, 5, false);
    parts.push(paint(stem, (_x, y, _z, o) => lerpHex(0x4a6b34, 0x6c9a48, y / rise, o), true));
    const leaf = new CircleGeometry(1, 14);
    leaf.scale(0.3 + (i % 2) * 0.04, 0.21, 1);
    leaf.rotateX(-Math.PI / 2);
    leaf.translate(0.3, 0, 0);
    leaf.rotateZ(0.45 + (i % 3) * 0.12);
    leaf.translate(reach, rise, 0);
    parts.push(paint(leaf, (x, _y, _z, o) => lerpHex(0x174a2c, 0x3f8f4e, (x - reach) / 0.6, o), true));
    for (const p of parts.slice(-2)) p.rotateY((i / n) * Math.PI * 2 + (i % 2) * 0.3);
  }
  return merge(parts);
}
