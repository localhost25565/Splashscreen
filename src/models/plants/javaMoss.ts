// Java Moss Carpet: a low, fuzzy mat of overlapping green mounds.
import { BufferGeometry, IcosahedronGeometry } from "three";
import { lerpHex, merge, paint, rng } from "../geo";

export function javaMoss(): BufferGeometry {
  const r = rng(41);
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 0.62;
    const x = Math.cos(a) * d * 1.15;
    const z = Math.sin(a) * d * 0.85;
    const s = 0.1 + r() * 0.1 + (1 - d) * 0.05;
    const tone = r();
    const g = new IcosahedronGeometry(s, 1);
    g.scale(1, 0.62, 1);
    g.translate(x, s * 0.35 + 0.02, z);
    parts.push(paint(g, (_x, y, _z, o) => lerpHex(0x2f6b2a + Math.floor(tone * 0x10) * 0x100, 0x8fd04a, y / 0.22 - 0.1 + tone * 0.2, o), true));
  }
  return merge(parts);
}
