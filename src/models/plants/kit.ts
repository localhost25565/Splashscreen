// Shared leaf builders for the plant models.
import { BufferGeometry, Color, Float32BufferAttribute } from "three";
import { lerpHex, paint } from "../geo";

export function gradientY(lo: number, hi: number, h: number) {
  return (_x: number, y: number, _z: number, o: Color) => lerpHex(lo, hi, y / h, o);
}

/** A curved tapered ribbon leaf rising from (0,0,0). */
export function ribbon(height: number, width: number, bendX: number, bendZ: number, segs: number, lo: number, hi: number) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const w = width * (1 - u * 0.85);
    const y = u * height;
    const x = bendX * u * u;
    const z = bendZ * u * u;
    pos.push(x - w / 2, y, z, x + w / 2, y, z);
    if (i < segs) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return paint(g, gradientY(lo, hi, height), true);
}

/** Broad pointed leaf (lens shape) arching out along +x. */
export function broadLeaf(len: number, width: number, arch: number, lo: number, hi: number) {
  const segs = 8;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const w = Math.sin(u * Math.PI) * width;
    const x = u * len * 0.55;
    const y = u * len * 0.95 - u * u * arch;
    pos.push(x, y, -w / 2, x + w * 0.15, y + w * 0.12, 0, x, y, w / 2);
    if (i < segs) {
      const a = i * 3, b = a + 3;
      idx.push(a, a + 1, b, a + 1, b + 1, b, a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return paint(g, (x, _y, _z, o) => lerpHex(lo, hi, x / (len * 0.55), o), true);
}
