// Procedural low-poly fish: faceted bodies with soft vertex-color gradients,
// fan fins with pleats, glossy black eyes. Nose points toward +Z.
import * as THREE from "three";
import { SPECIES, type SpeciesId } from "../config";
import { lerpHex, merge, paint, rng, tris } from "./geo";

export interface FishModel {
  root: THREE.Group;
  /** sways with the body */
  body: THREE.Mesh;
  tail: THREE.Object3D;
  finL: THREE.Object3D;
  finR: THREE.Object3D;
  material: THREE.MeshStandardMaterial;
  length: number;
}

interface Profile {
  len: number;
  /** keyframes from tail (t=0) to nose (t=1) */
  t: number[];
  h: number[];
  w: number[];
  /** vertical center offset per key (belly shape) */
  y?: number[];
  radial: number;
}

const PROFILES: Record<SpeciesId, Profile> = {
  betta: {
    len: 1,
    t: [0, 0.14, 0.38, 0.62, 0.84, 0.95, 1],
    h: [0.06, 0.085, 0.15, 0.165, 0.13, 0.08, 0.02],
    w: [0.03, 0.045, 0.085, 0.095, 0.08, 0.05, 0.015],
    y: [0, 0, -0.01, -0.012, 0, 0.01, 0.02],
    radial: 14,
  },
  guppy: {
    len: 0.95,
    t: [0, 0.16, 0.42, 0.66, 0.85, 0.95, 1],
    h: [0.05, 0.07, 0.12, 0.15, 0.12, 0.075, 0.02],
    w: [0.025, 0.04, 0.07, 0.085, 0.075, 0.045, 0.015],
    y: [0.01, 0, -0.01, -0.02, -0.005, 0.01, 0.02],
    radial: 14,
  },
  tetra: {
    len: 1,
    t: [0, 0.14, 0.36, 0.6, 0.82, 0.94, 1],
    h: [0.05, 0.075, 0.14, 0.16, 0.13, 0.08, 0.025],
    w: [0.025, 0.04, 0.07, 0.08, 0.07, 0.045, 0.015],
    radial: 14,
  },
  goldfish: {
    len: 0.85,
    t: [0, 0.12, 0.3, 0.52, 0.74, 0.9, 1],
    h: [0.07, 0.12, 0.27, 0.32, 0.28, 0.17, 0.05],
    w: [0.05, 0.09, 0.19, 0.22, 0.2, 0.13, 0.04],
    y: [0.03, 0.02, -0.02, -0.04, -0.02, 0.02, 0.03],
    radial: 14,
  },
};

function sample(arr: number[], ts: number[], t: number) {
  for (let i = 1; i < ts.length; i++) {
    if (t <= ts[i]) {
      const k = (t - ts[i - 1]) / (ts[i] - ts[i - 1]);
      return arr[i - 1] + (arr[i] - arr[i - 1]) * k;
    }
  }
  return arr[arr.length - 1];
}

/** Lofted body along z. Returns indexed geometry; caller paints it. */
function bodyGeometry(p: Profile, rings = 9) {
  const pos: number[] = [];
  const idx: number[] = [];
  const R = p.radial;
  const half = p.len / 2;
  // tail tip vertex
  pos.push(0, sample(p.y ?? [0], p.y ? p.t : [0], 0), -half - 0.01);
  for (let r = 0; r < rings; r++) {
    const t = (r + 0.5) / rings;
    const h = sample(p.h, p.t, t);
    const w = sample(p.w, p.t, t);
    const yo = p.y ? sample(p.y, p.t, t) : 0;
    const z = -half + t * p.len;
    for (let a = 0; a < R; a++) {
      const ang = (a / R) * Math.PI * 2 + Math.PI / 2;
      pos.push(Math.cos(ang) * w, Math.sin(ang) * h + yo, z);
    }
  }
  const noseY = p.y ? p.y[p.y.length - 1] : 0;
  pos.push(0, noseY, half + 0.015);
  const nose = pos.length / 3 - 1;
  for (let a = 0; a < R; a++) {
    const a2 = (a + 1) % R;
    idx.push(0, 1 + a2, 1 + a);
  }
  for (let r = 0; r < rings - 1; r++) {
    const b0 = 1 + r * R;
    const b1 = 1 + (r + 1) * R;
    for (let a = 0; a < R; a++) {
      const a2 = (a + 1) % R;
      idx.push(b0 + a, b0 + a2, b1 + a);
      idx.push(b0 + a2, b1 + a2, b1 + a);
    }
  }
  const last = 1 + (rings - 1) * R;
  for (let a = 0; a < R; a++) {
    const a2 = (a + 1) % R;
    idx.push(last + a, last + a2, nose);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/**
 * A fan fin in the YZ plane (x = pleat offset). Base points form a line,
 * tip points an arc; triangles connect them. `colorAt(u)` gets 0 at base, 1 at tip.
 */
function fanFin(
  base: [number, number][], // [y,z]
  tips: [number, number][], // [y,z]
  pleat: number,
  c0: number,
  c1: number,
  stripe = 0,
  c2?: number,
) {
  const pts: number[] = [];
  const cols: number[] = [];
  const col = new THREE.Color();
  const n = tips.length;
  const push = (x: number, y: number, z: number, u: number, i: number) => {
    pts.push(x, y, z);
    if (u === 0) lerpHex(c0, c0, 0, col);
    else if (stripe && c2 !== undefined && i % 2 === 1) lerpHex(c0, c2, u, col);
    else lerpHex(c0, c1, u, col);
    cols.push(col.r, col.g, col.b);
  };
  for (let i = 0; i < n - 1; i++) {
    const bi = Math.min(base.length - 1, Math.floor((i / (n - 1)) * base.length));
    const bj = Math.min(base.length - 1, Math.floor(((i + 1) / (n - 1)) * base.length));
    const b = base[bi];
    const b2 = base[bj];
    const ta = tips[i];
    const tb = tips[i + 1];
    const xa = 0 * pleat;
    const xb = 0;
    push(0, b[0], b[1], 0, i);
    push(xa, ta[0], ta[1], 1, i);
    push(xb, tb[0], tb[1], 1, i + 1);
    if (bi !== bj) {
      push(0, b[0], b[1], 0, i);
      push(xb, tb[0], tb[1], 1, i + 1);
      push(0, b2[0], b2[1], 0, i);
    }
  }
  // Duplicate every triangle with reversed winding so both sides are front faces,
  // and give fins one soft "up & out" normal so they light evenly like thin membranes.
  const n0 = pts.length;
  for (let i = 0; i < n0; i += 9) {
    pts.push(pts[i], pts[i + 1], pts[i + 2], pts[i + 6], pts[i + 7], pts[i + 8], pts[i + 3], pts[i + 4], pts[i + 5]);
    cols.push(cols[i], cols[i + 1], cols[i + 2], cols[i + 6], cols[i + 7], cols[i + 8], cols[i + 3], cols[i + 4], cols[i + 5]);
  }
  const nrm = new Float32Array(pts.length);
  for (let i = 0; i < nrm.length; i += 3) {
    nrm[i] = 0;
    nrm[i + 1] = 0.8;
    nrm[i + 2] = 0.6;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  return g;
}

function arc(n: number, from: number, to: number, r: (i: number, u: number) => number, cy = 0, cz = 0, back = -1) {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const a = THREE.MathUtils.degToRad(from + (to - from) * u);
    const rr = r(i, u);
    out.push([cy + Math.sin(a) * rr, cz + back * Math.cos(a) * rr]);
  }
  return out;
}

function eye(x: number, y: number, z: number, r: number) {
  const e = paint(new THREE.SphereGeometry(r, 12, 8), (_x, _y, _z, o) => o.setHex(0x0a0a10), true);
  e.scale(0.55, 1, 1);
  e.translate(x, y, z);
  const hl = paint(new THREE.SphereGeometry(r * 0.32, 8, 6), (_x, _y, _z, o) => o.setHex(0xffffff), true);
  hl.translate(x + Math.sign(x) * r * 0.42, y + r * 0.38, z + r * 0.3);
  return [e, hl];
}

function mirrorX(g: THREE.BufferGeometry) {
  const m = g.clone();
  m.scale(-1, 1, 1);
  // flip winding
  const p = m.getAttribute("position") as THREE.BufferAttribute;
  const c = m.getAttribute("color") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i += 3) {
    for (const a of [p, c]) {
      const x = a.getX(i + 1), y = a.getY(i + 1), z = a.getZ(i + 1);
      a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2));
      a.setXYZ(i + 2, x, y, z);
    }
  }
  m.computeVertexNormals();
  return m;
}

const _h = new THREE.Color();

const geoCache = new Map<string, { body: THREE.BufferGeometry; tail: THREE.BufferGeometry; fin: THREE.BufferGeometry; finPos: THREE.Vector3; len: number }>();

function buildGeometries(species: SpeciesId, variantId: string) {
  const key = species + ":" + variantId;
  const hit = geoCache.get(key);
  if (hit) return hit;
  const def = SPECIES[species];
  const v = def.variants.find((x) => x.id === variantId) ?? def.variants[0];
  const p = PROFILES[species];
  const half = p.len / 2;
  const [b0, b1] = v.body;
  const [f0, f1] = v.fin;
  const parts: THREE.BufferGeometry[] = [];

  // ---------- body ----------
  const bodyColor = (x: number, y: number, z: number, o: THREE.Color) => {
    const t = (z + half) / p.len; // 0 tail .. 1 nose
    const hh = sample(p.h, p.t, THREE.MathUtils.clamp(t, 0, 1)) || 0.05;
    const yc = p.y ? sample(p.y, p.t, THREE.MathUtils.clamp(t, 0, 1)) : 0;
    const vy = (y - yc) / hh; // -1 belly .. 1 back
    switch (species) {
      case "betta":
        lerpHex(b1, b0, t * 1.2, o);
        o.lerp(_h.setHex(f0), Math.max(0, 0.45 - t) * 1.2);
        o.offsetHSL(0, 0, -0.06 * vy);
        break;
      case "guppy":
        lerpHex(b0, b1, 1 - t * 1.6, o);
        if (t < 0.35) o.lerp(_h.setHex(f0), (0.35 - t) * 2);
        o.offsetHSL(0, 0, -0.08 * vy);
        break;
      case "tetra": {
        // dark back, neon stripe, silver belly, red rear belly
        if (vy > 0.62) o.setHex(0x4d5f5c);
        else if (vy > 0.05) o.setHex(b1);
        else if (t < 0.6) o.setHex(f0);
        else o.setHex(b0);
        if (vy > 0.05 && vy <= 0.62 && t > 0.92) o.setHex(0x9fb3b8);
        break;
      }
      case "goldfish": {
        lerpHex(b0, b1, (vy + 1) * 0.5, o);
        o.lerp(_h.setHex(0xfff6dd), Math.max(0, -vy - 0.4) * 0.6);
        break;
      }
    }
  };
  const body = paint(bodyGeometry(p, 16), bodyColor, true);
  parts.push(body);

  // ---------- eyes ----------
  const er = species === "goldfish" ? 0.06 : species === "tetra" ? 0.045 : 0.04;
  const et = 0.85;
  const ez = -half + et * p.len;
  const ew = sample(p.w, p.t, et);
  const ey = sample(p.h, p.t, et) * 0.28 + (p.y ? sample(p.y, p.t, et) : 0);
  parts.push(...eye(ew * 0.82, ey, ez, er), ...eye(-ew * 0.82, ey, ez, er));
  if (species === "tetra") {
    // tetras have big silvery eyes ringed in blue
    const ring = paint(new THREE.TorusGeometry(er * 1.05, er * 0.25, 6, 12), (_x, _y, _z, o) => o.setHex(0x3fb8ff), true);
    ring.rotateY(Math.PI / 2);
    const r2 = ring.clone();
    ring.translate(ew * 0.9, ey, ez);
    r2.translate(-ew * 0.9, ey, ez);
    parts.push(ring, r2);
  }

  // ---------- dorsal / anal / ventral fins (static, part of body) ----------
  const topAt = (t: number) => sample(p.h, p.t, t) + (p.y ? sample(p.y, p.t, t) : 0);
  const botAt = (t: number) => -sample(p.h, p.t, t) + (p.y ? sample(p.y, p.t, t) : 0);
  const zAt = (t: number) => -half + t * p.len;
  const line = (t0: number, t1: number, n: number, top: boolean): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const t = t0 + ((t1 - t0) * i) / (n - 1);
      out.push([(top ? topAt(t) : botAt(t)) * 0.92, zAt(t)]);
    }
    return out;
  };
  if (species === "betta") {
    const dBase = line(0.18, 0.55, 3, true);
    const dTips = arc(7, 10, 75, (i) => 0.34 + 0, topAt(0.4), zAt(0.38), -1);
    parts.push(fanFin(dBase, dTips, 0.01, f0, f1));
    const aBase = line(0.15, 0.68, 4, false);
    const aTips = arc(9, -8, -88, (i, u) => 0.28 + u * 0.14 + 0, botAt(0.45), zAt(0.45), -1);
    parts.push(fanFin(aBase, aTips, 0.012, f0, f1));
    // ventral streamers
    const vBase: [number, number][] = [[botAt(0.74), zAt(0.74)]];
    const vT: [number, number][] = [[botAt(0.74) - 0.28, zAt(0.62)], [botAt(0.74) - 0.24, zAt(0.58)]];
    parts.push(fanFin(vBase, vT, 0, f0, f1));
  } else if (species === "guppy") {
    const dBase = line(0.3, 0.55, 2, true);
    const dTips = arc(4, 30, 70, (i) => 0.18 + i * 0.02, topAt(0.42), zAt(0.42), -1);
    parts.push(fanFin(dBase, dTips, 0.01, f0, f1));
    const aBase = line(0.28, 0.4, 2, false);
    parts.push(fanFin(aBase, [[botAt(0.34) - 0.08, zAt(0.25)], [botAt(0.34) - 0.06, zAt(0.2)]], 0, b0, f1));
  } else if (species === "tetra") {
    const dBase = line(0.45, 0.6, 2, true);
    parts.push(fanFin(dBase, [[topAt(0.5) + 0.12, zAt(0.42)], [topAt(0.5) + 0.08, zAt(0.36)]], 0, 0xdfe8ee, 0xf3f6f8));
    const aBase = line(0.2, 0.42, 3, false);
    parts.push(fanFin(aBase, [[botAt(0.3) - 0.09, zAt(0.22)], [botAt(0.3) - 0.08, zAt(0.14)], [botAt(0.3) - 0.04, zAt(0.1)]], 0, 0xdfe8ee, 0xf3f6f8));
  } else {
    const dBase = line(0.3, 0.68, 3, true);
    const dTips = arc(6, 15, 80, (i) => 0.3 + 0, topAt(0.5), zAt(0.48), -1);
    parts.push(fanFin(dBase, dTips, 0.01, f0, f1));
    const aBase = line(0.18, 0.32, 2, false);
    const aT: [number, number][] = [[botAt(0.25) - 0.18, zAt(0.1)], [botAt(0.25) - 0.14, zAt(0.02)]];
    const anal = fanFin(aBase, aT, 0, f0, f1);
    const anal2 = anal.clone();
    anal.rotateZ(0.25);
    anal2.rotateZ(-0.25);
    parts.push(anal, anal2);
  }

  // ---------- tail (pivot at body tail end, extends toward -Z) ----------
  let tail: THREE.BufferGeometry;
  if (species === "betta") {
    const base: [number, number][] = [[0.07, 0], [0.02, 0.01], [-0.03, 0.01], [-0.08, 0]];
    const tips = arc(17, 78, -78, (i, u) => 0.52 + Math.sin(u * Math.PI) * 0.12 + 0, 0, 0, -1);
    tail = fanFin(base, tips, 0.015, f0, f1);
  } else if (species === "guppy") {
    const base: [number, number][] = [[0.04, 0], [-0.04, 0]];
    const tips = arc(15, 48, -48, (i, u) => 0.62 + Math.sin(u * Math.PI) * 0.06 + 0, 0, 0, -1);
    tail = fanFin(base, tips, 0, f0, f1);
  } else if (species === "tetra") {
    const base: [number, number][] = [[0.04, 0], [-0.04, 0]];
    const tips: [number, number][] = [[0.2, -0.22], [0.05, -0.13], [0, -0.1], [-0.05, -0.13], [-0.2, -0.22]];
    tail = fanFin(base, tips, 0.005, 0xe2ecef, 0xf4f7f9);
  } else {
    // fancy double tail: two splayed flowing fans
    const base: [number, number][] = [[0.08, 0], [0, 0.01], [-0.08, 0]];
    const tips = arc(15, 70, -70, (i, u) => 0.48 + Math.sin(u * Math.PI) * 0.12 + 0, 0, 0, -1);
    const l = fanFin(base, tips, 0.012, f0, f1);
    const r = l.clone();
    l.rotateZ(0.42);
    r.rotateZ(-0.42);
    tail = merge([l, r]);
  }

  // ---------- pectoral fin (right side; left is mirrored) ----------
  const pecSize = species === "goldfish" ? 0.2 : species === "betta" ? 0.16 : 0.1;
  const fin = fanFin(
    [[0.02, 0], [-0.02, 0]],
    arc(4, -30, -100, () => pecSize, 0, 0, -1),
    0.01,
    species === "tetra" ? 0xdfe8ee : f0,
    species === "tetra" ? 0xf2f6f8 : f1,
  );
  fin.rotateZ(-0.5); // splay outward
  const finT = 0.68;
  const finPos = new THREE.Vector3(sample(p.w, p.t, finT) * 0.9, botAt(finT) * 0.45, zAt(finT));

  const res = { body: merge(parts), tail, fin, finPos, len: p.len };
  geoCache.set(key, res);
  return res;
}

const baseMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  flatShading: false,
  roughness: 0.75,
  metalness: 0.0,
  side: THREE.FrontSide,
});

export function buildFish(species: SpeciesId, variant: string): FishModel {
  const g = buildGeometries(species, variant);
  const material = baseMaterial.clone();
  const root = new THREE.Group();
  const body = new THREE.Mesh(g.body, material);
  root.add(body);
  const tail = new THREE.Object3D();
  tail.position.set(0, 0, -g.len / 2 + 0.02);
  tail.add(new THREE.Mesh(g.tail, material));
  body.add(tail);
  const finR = new THREE.Object3D();
  finR.position.copy(g.finPos);
  finR.add(new THREE.Mesh(g.fin, material));
  const finL = new THREE.Object3D();
  finL.position.copy(g.finPos).setX(-g.finPos.x);
  finL.scale.x = -1;
  finL.add(new THREE.Mesh(g.fin, material));
  body.add(finR, finL);
  const s = SPECIES[species].size * 1.2;
  root.scale.setScalar(s);
  return { root, body, tail, finL, finR, material, length: g.len * s };
}

// rng is re-exported for other model modules that want deterministic variety
export { rng, tris, mirrorX };
