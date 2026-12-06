// Fixed procedural models for plants, decor and gear. Every model is deterministic
// (same shape each time) and uses smooth-shaded vertex colors, no textures.
import * as THREE from "three";
import { lerpHex, merge, paint, rng } from "./geo";

const C = new THREE.Color();

function gradientY(lo: number, hi: number, h: number) {
  return (_x: number, y: number, _z: number, o: THREE.Color) => lerpHex(lo, hi, y / h, o);
}

/** A curved tapered ribbon leaf rising from (0,0,0). */
function ribbon(height: number, width: number, bendX: number, bendZ: number, segs: number, lo: number, hi: number) {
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
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return paint(g, gradientY(lo, hi, height), true);
}

/** Broad pointed leaf (lens shape) arching out along +x. */
function broadLeaf(len: number, width: number, arch: number, lo: number, hi: number) {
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
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return paint(g, (x, _y, _z, o) => lerpHex(lo, hi, x / (len * 0.55), o), true);
}

export function plantGeometry(id: string): THREE.BufferGeometry {
  const r = rng(id === "grass" ? 11 : id === "fern" ? 23 : 37);
  const parts: THREE.BufferGeometry[] = [];
  if (id === "grass") {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const h = 2.1 + r() * 1.1;
      const g = ribbon(h, 0.16, Math.cos(a) * 0.5, Math.sin(a) * 0.3, 7, 0x2f7d3a, 0x9be06b);
      g.translate(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.08);
      parts.push(g);
    }
  } else if (id === "fern") {
    for (let s = 0; s < 3; s++) {
      const sx = (s - 1) * 0.18, sz = (s % 2) * 0.12 - 0.06;
      const h = 1.8 + s * 0.35;
      parts.push(paint(new THREE.CylinderGeometry(0.02, 0.03, h, 5, 1), (_x, _y, _z, o) => o.setHex(0x3d7a35), true).translate(sx, h / 2, sz));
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
  } else {
    // sword plant: rosette of big arching leaves
    const n = 9;
    for (let i = 0; i < n; i++) {
      const len = 1.5 + (i % 3) * 0.35;
      const leaf = broadLeaf(len, 0.42, len * 0.45, 0x2b7a3c, 0x7fd36a);
      leaf.rotateY((i / n) * Math.PI * 2 + 0.3);
      parts.push(leaf);
    }
  }
  return merge(parts);
}

/** Smooth rock: subdivided icosahedron with fixed seeded bumps. */
function rock(seed: number, r: number, sx: number, sy: number, sz: number, base = 0x6f7f8a, light = 0xb9c6cc) {
  const g = new THREE.IcosahedronGeometry(r, 2);
  // indexed copy so bumps stay welded and normals smooth
  const welded = weld(g);
  jitterIndexed(welded, r * 0.22, seed);
  welded.scale(sx, sy, sz);
  return paint(welded, (_x, y, _z, o) => lerpHex(base, light, (y / (r * sy) + 1) * 0.5, o), true);
}

function weld(g: THREE.BufferGeometry) {
  const p = g.getAttribute("position") as THREE.BufferAttribute;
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
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  out.setIndex(idx);
  g.dispose();
  return out;
}

function jitterIndexed(g: THREE.BufferGeometry, amt: number, seed: number) {
  const r = rng(seed);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const s = 1 + (r() - 0.5) * amt * 2;
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s);
  }
}

export function decorGeometry(id: string): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  switch (id) {
    case "rocks":
      parts.push(rock(3, 0.42, 1.2, 0.8, 1).translate(0, 0.18, 0));
      parts.push(rock(5, 0.3, 1.1, 0.9, 1.2).translate(0.5, 0.12, 0.15));
      parts.push(rock(9, 0.22, 1, 0.8, 1).translate(-0.42, 0.08, 0.25));
      parts.push(rock(13, 0.16, 1, 0.9, 1, 0x8a7d70, 0xd4c7b5).translate(0.15, 0.05, 0.45));
      break;
    case "arch": {
      const t = new THREE.TorusGeometry(0.75, 0.2, 8, 18, Math.PI);
      const a = paint(weld(t), (_x, y, _z, o) => lerpHex(0x7c6a5a, 0xc9b39a, y / 0.95, o), true);
      parts.push(a);
      parts.push(rock(17, 0.3, 1.1, 0.7, 1, 0x7c6a5a, 0xb9a28a).translate(-0.78, 0.06, 0));
      parts.push(rock(19, 0.3, 1.1, 0.7, 1, 0x7c6a5a, 0xb9a28a).translate(0.78, 0.06, 0));
      parts.push(rock(23, 0.15, 1, 0.8, 1, 0x7c6a5a, 0xb9a28a).translate(0.25, 0.97, 0.08));
      break;
    }
    case "castle": {
      const wallC = (_x: number, y: number, _z: number, o: THREE.Color) => lerpHex(0xb9a9c9, 0xe9e1f0, y / 2, o);
      const roofC = (_x: number, y: number, _z: number, o: THREE.Color) => lerpHex(0x4f7fe0, 0x9fc4ff, (y - 1.3) / 0.8, o);
      parts.push(paint(new THREE.BoxGeometry(0.9, 1.1, 0.7, 1, 1, 1), wallC).translate(0, 0.55, 0));
      for (const x of [-0.6, 0.6]) {
        parts.push(paint(new THREE.CylinderGeometry(0.24, 0.27, 1.5, 12), wallC, true).translate(x, 0.75, 0));
        parts.push(paint(new THREE.ConeGeometry(0.32, 0.6, 12), roofC, true).translate(x, 1.8, 0));
      }
      parts.push(paint(new THREE.CylinderGeometry(0.2, 0.22, 0.6, 12), wallC, true).translate(0, 1.35, 0));
      parts.push(paint(new THREE.ConeGeometry(0.28, 0.5, 12), roofC, true).translate(0, 1.9, 0));
      // door + windows
      const dark = (_x: number, _y: number, _z: number, o: THREE.Color) => o.setHex(0x2b2140);
      parts.push(paint(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12, 1, false, 0, Math.PI), dark).rotateX(Math.PI / 2).rotateZ(Math.PI / 2 * 0).translate(0, 0.35, 0.36));
      parts.push(paint(new THREE.BoxGeometry(0.36, 0.35, 0.04), dark).translate(0, 0.18, 0.36));
      for (const x of [-0.6, 0.6]) parts.push(paint(new THREE.BoxGeometry(0.1, 0.18, 0.04), dark).translate(x, 1.05, 0.26));
      break;
    }
    case "wood": {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.8, 0.05, 0),
        new THREE.Vector3(-0.3, 0.3, 0.1),
        new THREE.Vector3(0.2, 0.55, -0.05),
        new THREE.Vector3(0.65, 1.05, 0.05),
      ]);
      const woodC = (_x: number, y: number, _z: number, o: THREE.Color) => lerpHex(0x5a3b26, 0xa57a52, y, o);
      parts.push(paint(new THREE.TubeGeometry(curve, 12, 0.11, 7, false), woodC, true));
      const b = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.1, 0.4, 0.05), new THREE.Vector3(-0.35, 0.75, 0.1), new THREE.Vector3(-0.45, 1.0, 0)]);
      parts.push(paint(new THREE.TubeGeometry(b, 6, 0.06, 6, false), woodC, true));
      const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0.3, 0.6, 0), new THREE.Vector3(0.6, 0.55, 0.2), new THREE.Vector3(0.85, 0.65, 0.3)]);
      parts.push(paint(new THREE.TubeGeometry(c, 6, 0.05, 6, false), woodC, true));
      break;
    }
  }
  return merge(parts);
}

export function gearGeometry(id: string): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  switch (id) {
    case "bubbler":
      parts.push(paint(new THREE.CylinderGeometry(0.22, 0.26, 0.16, 14), (_x, y, _z, o) => lerpHex(0x5f7d8f, 0x9ab8c6, y + 0.5, o), true).translate(0, 0.08, 0));
      parts.push(paint(new THREE.CylinderGeometry(0.025, 0.025, 4.4, 6), (_x, _y, _z, o) => o.setHex(0xd7f0f6), true).translate(0.18, 2.3, -0.2));
      break;
    case "heater":
      parts.push(paint(new THREE.CylinderGeometry(0.1, 0.1, 2.0, 12), (_x, y, _z, o) => lerpHex(0xff6a3a, 0xffe2c8, (y + 1) / 2, o), true).translate(0, 1.0, 0));
      parts.push(paint(new THREE.CylinderGeometry(0.13, 0.13, 0.3, 12), (_x, _y, _z, o) => o.setHex(0x2f3a44), true).translate(0, 2.1, 0));
      break;
    case "chiller":
      parts.push(paint(new THREE.CylinderGeometry(0.1, 0.1, 2.0, 12), (_x, y, _z, o) => lerpHex(0x3aa0ff, 0xdff2ff, (y + 1) / 2, o), true).translate(0, 1.0, 0));
      parts.push(paint(new THREE.CylinderGeometry(0.13, 0.13, 0.3, 12), (_x, _y, _z, o) => o.setHex(0x2f3a44), true).translate(0, 2.1, 0));
      break;
    case "filter2":
    case "filter3":
    case "filter1": {
      const big = id === "filter3" ? 1.3 : id === "filter2" ? 1.1 : 0.9;
      parts.push(paint(new THREE.BoxGeometry(0.7 * big, 1.2 * big, 0.45), (_x, y, _z, o) => lerpHex(0x34424e, 0x6c8494, y + 0.6, o)).translate(0, -0.6 * big, 0));
      parts.push(paint(new THREE.BoxGeometry(0.5 * big, 0.08, 0.3), (_x, _y, _z, o) => o.setHex(id === "filter3" ? 0x7de0a0 : id === "filter2" ? 0x7fc8ff : 0xb0b8c0)).translate(0, -0.25 * big, 0.2));
      break;
    }
  }
  return merge(parts);
}

/** Small reusable pieces for instanced systems. */
export const SHARED = {
  bubble: new THREE.IcosahedronGeometry(1, 1),
  pellet: new THREE.IcosahedronGeometry(1, 1),
  flake: new THREE.CircleGeometry(1, 6),
  algae: new THREE.CircleGeometry(1, 9),
  waste: new THREE.SphereGeometry(1, 6, 4),
};

export { C };
