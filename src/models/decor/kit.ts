// Shared helpers for decor models: smooth bumpy rocks and vertex welding.
import { BufferAttribute, BufferGeometry, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry, Quaternion, Vector3 } from "three";
import { lerpHex, paint, rng, solid } from "../geo";

/** Smooth rock: subdivided icosahedron with fixed seeded bumps (same shape every time). */
export function rock(seed: number, r: number, sx: number, sy: number, sz: number, base = 0x6f7f8a, light = 0xb9c6cc) {
  const welded = weld(new IcosahedronGeometry(r, 2));
  jitterIndexed(welded, r * 0.22, seed);
  welded.scale(sx, sy, sz);
  return paint(welded, (_x, y, _z, o) => lerpHex(base, light, (y / (r * sy) + 1) * 0.5, o), true);
}

/** Merge duplicate vertices into an indexed geometry so normals come out smooth. */
export function weld(g: BufferGeometry) {
  // walk triangles in order; read through the index if the source already has one
  const src = g.index ? g.toNonIndexed() : g;
  const p = src.getAttribute("position") as BufferAttribute;
  const map = new Map<string, number>();
  const verts: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    let v = map.get(k);
    if (v === undefined) {
      v = verts.length / 3;
      verts.push(p.getX(i), p.getY(i), p.getZ(i));
      map.set(k, v);
    }
    idx.push(v);
  }
  const out = new BufferGeometry();
  out.setAttribute("position", new Float32BufferAttribute(verts, 3));
  out.setIndex(idx);
  if (src !== g) src.dispose();
  g.dispose();
  return out;
}

function jitterIndexed(g: BufferGeometry, amt: number, seed: number) {
  const r = rng(seed);
  const p = g.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const s = 1 + (r() - 0.5) * amt * 2;
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s);
  }
}

/** A thin straight rod (cylinder) from point a to point b, for rails, rigging and masts. */
export function rod(a: [number, number, number], b: [number, number, number], r: number, hex: number, sides = 5): BufferGeometry {
  const from = new Vector3(...a);
  const dir = new Vector3(...b).sub(from);
  const g = new CylinderGeometry(r, r, dir.length(), sides);
  g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.clone().normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return solid(g, hex);
}
