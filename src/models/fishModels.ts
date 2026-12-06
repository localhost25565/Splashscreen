// Fixed procedural fish models in a soft low-poly style: smooth-shaded bodies with
// gentle vertex-color gradients, rounded spline-outlined fins, glossy eyes.
// Each fish is ONE merged mesh. Swimming is a smooth body wave done in the vertex
// shader, so there are no hinged parts that kink or clip. Nose points toward +Z.
import * as THREE from "three";
import { SPECIES, type SpeciesId } from "../config";
import { lerpHex, paint } from "./geo";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export interface FishUniforms {
  uPhase: { value: number };
  uAmp: { value: number };
  uPec: { value: number };
  uZ0: { value: number };
  uZ1: { value: number };
}

export interface FishModel {
  root: THREE.Group;
  /** the merged mesh (rolled when sick) */
  body: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  uniforms: FishUniforms;
  /** body length (nose to tail base), world units */
  length: number;
  /** overall length including the tail fin, world units */
  total: number;
  /** nose distance in front of the origin (world units) */
  noseZ: number;
  /** horizontal reach from the origin in any yaw (world units) */
  radius: number;
  /** fin reach above / below the origin (world units) */
  up: number;
  down: number;
}

interface Profile {
  len: number;
  /** keyframes from tail (t=0) to nose (t=1) */
  t: number[];
  h: number[];
  w: number[];
  /** vertical center offset per key (belly shape) */
  y?: number[];
}

const PROFILES: Record<SpeciesId, Profile> = {
  betta: {
    len: 1,
    t: [0, 0.14, 0.38, 0.62, 0.84, 0.95, 1],
    h: [0.06, 0.085, 0.15, 0.165, 0.13, 0.08, 0.025],
    w: [0.03, 0.045, 0.085, 0.095, 0.08, 0.05, 0.02],
    y: [0, 0, -0.01, -0.012, 0, 0.01, 0.02],
  },
  guppy: {
    len: 0.95,
    t: [0, 0.16, 0.42, 0.66, 0.85, 0.95, 1],
    h: [0.05, 0.07, 0.12, 0.15, 0.12, 0.075, 0.025],
    w: [0.025, 0.04, 0.07, 0.085, 0.075, 0.045, 0.02],
    y: [0.01, 0, -0.01, -0.02, -0.005, 0.01, 0.02],
  },
  tetra: {
    len: 1,
    t: [0, 0.14, 0.36, 0.6, 0.82, 0.94, 1],
    h: [0.05, 0.075, 0.14, 0.16, 0.13, 0.085, 0.03],
    w: [0.025, 0.04, 0.07, 0.08, 0.07, 0.048, 0.02],
  },
  goldfish: {
    len: 0.85,
    t: [0, 0.12, 0.3, 0.52, 0.74, 0.9, 1],
    h: [0.07, 0.12, 0.27, 0.32, 0.28, 0.17, 0.06],
    w: [0.05, 0.09, 0.19, 0.22, 0.2, 0.13, 0.05],
    y: [0.03, 0.02, -0.02, -0.04, -0.02, 0.02, 0.03],
  },
};

/** Catmull-Rom interpolation through the profile keys: smooth silhouette, no flat spots or kinks */
function sample(arr: number[], ts: number[], t: number) {
  t = THREE.MathUtils.clamp(t, 0, 1);
  const n = ts.length;
  let i = 1;
  while (i < n - 1 && t > ts[i]) i++;
  const k = (t - ts[i - 1]) / (ts[i] - ts[i - 1]);
  const p0 = arr[Math.max(0, i - 2)], p1 = arr[i - 1], p2 = arr[i], p3 = arr[Math.min(n - 1, i + 1)];
  const k2 = k * k, k3 = k2 * k;
  return 0.5 * (2 * p1 + (-p0 + p2) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k2 + (-p0 + 3 * p1 - 3 * p2 + p3) * k3);
}

/** Lofted body along z with rounded ends. Indexed (smooth normals). */
function bodyGeometry(p: Profile, rings = 22, radial = 16) {
  const pos: number[] = [];
  const idx: number[] = [];
  const half = p.len / 2;
  const yAt = (t: number) => (p.y ? sample(p.y, p.t, t) : 0);
  // cosine ring spacing → more rings near the nose & tail so the ends stay round
  const ts: number[] = [];
  for (let r = 0; r < rings; r++) ts.push(0.5 - 0.5 * Math.cos(((r + 0.5) / rings) * Math.PI));
  pos.push(0, yAt(0), -half - 0.012);
  for (const t of ts) {
    // round the very ends: radius eases to 0 like an ellipsoid cap
    const cap = Math.min(1, Math.sqrt(Math.min(t, 1 - t) / 0.03));
    const h = sample(p.h, p.t, t) * (t > 0.5 ? cap : 1);
    const w = sample(p.w, p.t, t) * (t > 0.5 ? cap : 1);
    const z = -half + t * p.len;
    for (let a = 0; a < radial; a++) {
      const ang = (a / radial) * Math.PI * 2 + Math.PI / 2;
      pos.push(Math.cos(ang) * w, Math.sin(ang) * h + yAt(t), z);
    }
  }
  pos.push(0, yAt(1), half + 0.004);
  const nose = pos.length / 3 - 1;
  for (let a = 0; a < radial; a++) idx.push(0, 1 + ((a + 1) % radial), 1 + a);
  for (let r = 0; r < rings - 1; r++) {
    const b0 = 1 + r * radial, b1 = 1 + (r + 1) * radial;
    for (let a = 0; a < radial; a++) {
      const a2 = (a + 1) % radial;
      idx.push(b0 + a, b0 + a2, b1 + a, b0 + a2, b1 + a2, b1 + a);
    }
  }
  const last = 1 + (rings - 1) * radial;
  for (let a = 0; a < radial; a++) idx.push(last + a, last + ((a + 1) % radial), nose);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

type P2 = [number, number]; // [y, z]

/**
 * A thin membrane fin in the YZ plane. `outline` control points are smoothed with a
 * Catmull-Rom spline into a soft rounded edge and fanned from `root`. The root and the
 * outline's first/last points sit inside the body, so no straight base edge shows.
 * Both windings are emitted (two front faces) with one soft normal so fins light evenly.
 */
function fin(root: P2, outline: P2[], c0: number, c1: number, segs = 40, gamma = 0.85) {
  const curve = new THREE.SplineCurve(outline.map(([y, z]) => new THREE.Vector2(z, y)));
  const pts = curve.getSpacedPoints(segs);
  let maxD = 0;
  for (const q of pts) maxD = Math.max(maxD, Math.hypot(q.x - root[1], q.y - root[0]));
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const push = (y: number, z: number, u: number) => {
    pos.push(0, y, z);
    lerpHex(c0, c1, Math.pow(u, gamma), c);
    col.push(c.r, c.g, c.b);
  };
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    push(root[0], root[1], 0);
    push(a.y, a.x, Math.hypot(a.x - root[1], a.y - root[0]) / maxD);
    push(b.y, b.x, Math.hypot(b.x - root[1], b.y - root[0]) / maxD);
  }
  return membrane(pos, col);
}

function membrane(pos: number[], col: number[]) {
  const n0 = pos.length;
  for (let i = 0; i < n0; i += 9) {
    pos.push(pos[i], pos[i + 1], pos[i + 2], pos[i + 6], pos[i + 7], pos[i + 8], pos[i + 3], pos[i + 4], pos[i + 5]);
    col.push(col[i], col[i + 1], col[i + 2], col[i + 6], col[i + 7], col[i + 8], col[i + 3], col[i + 4], col[i + 5]);
  }
  const nrm = new Float32Array(pos.length);
  for (let i = 0; i < nrm.length; i += 3) {
    nrm[i + 1] = 0.8;
    nrm[i + 2] = 0.6;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  return g;
}

/** rotate a fin about its root and move it (rotations in radians) */
function place(g: THREE.BufferGeometry, root: P2, x: number, rotY = 0, rotZ = 0, rotX = 0) {
  g.translate(0, -root[0], -root[1]);
  if (rotX) g.rotateX(rotX);
  if (rotZ) g.rotateZ(rotZ);
  if (rotY) g.rotateY(rotY);
  g.translate(x, root[0], root[1]);
  return g;
}

function eye(x: number, y: number, z: number, r: number) {
  const e = paint(new THREE.SphereGeometry(r, 14, 10), (_x, _y, _z, o) => o.setHex(0x0a0a10), true);
  e.scale(0.6, 1, 1);
  e.translate(x, y, z);
  const hl = paint(new THREE.SphereGeometry(r * 0.3, 8, 6), (_x, _y, _z, o) => o.setHex(0xffffff), true);
  hl.translate(x + Math.sign(x) * r * 0.48, y + r * 0.36, z + r * 0.3);
  return [e, hl];
}

/** pectoral paddle; returns geometry with aPec ramp (0 at root → 1 at tip) */
function pectoral(scale: number, c0: number, c1: number) {
  const s = scale;
  const g = fin([0, 0], [[0.02 * s, 0.03 * s], [0.05 * s, -0.04 * s], [0.035 * s, -0.14 * s], [-0.01 * s, -0.19 * s], [-0.05 * s, -0.12 * s], [-0.035 * s, 0.0], [-0.01 * s, 0.03 * s]], c0, c1, 18);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const ramp = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) ramp[i] = Math.min(1, Math.hypot(p.getY(i), p.getZ(i)) / (0.19 * s));
  g.setAttribute("aPec", new THREE.BufferAttribute(ramp, 1));
  return g;
}

const _h = new THREE.Color();

interface Built {
  geo: THREE.BufferGeometry;
  len: number;
  z0: number;
  z1: number;
  nose: number;
  box: THREE.Box3;
}
const geoCache = new Map<string, Built>();

function buildGeometry(species: SpeciesId, variantId: string): Built {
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
  const pecParts: THREE.BufferGeometry[] = [];

  // ---------- body ----------
  const sm = THREE.MathUtils.smoothstep;
  const bodyColor = (_x: number, y: number, z: number, o: THREE.Color) => {
    const t = THREE.MathUtils.clamp((z + half) / p.len, 0, 1);
    const hh = sample(p.h, p.t, t) || 0.05;
    const yc = p.y ? sample(p.y, p.t, t) : 0;
    const vy = THREE.MathUtils.clamp((y - yc) / hh, -1, 1); // -1 belly .. 1 back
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
        // silver belly with red rear, glowing stripe, dark back: soft blends, no hard steps
        o.setHex(b0);
        o.lerp(_h.setHex(f0), sm(0.62 - t, 0, 0.12) * sm(-vy + 0.2, 0, 0.35));
        o.lerp(_h.setHex(b1), sm(vy, -0.05, 0.2) * (1 - sm(vy, 0.5, 0.72)) * sm(0.95 - t, 0, 0.08));
        o.lerp(_h.setHex(0x4d5f5c), sm(vy, 0.55, 0.85));
        break;
      }
      case "goldfish":
        lerpHex(b0, b1, (vy + 1) * 0.5, o);
        o.lerp(_h.setHex(0xfff6dd), Math.max(0, -vy - 0.4) * 0.6);
        break;
    }
  };
  parts.push(paint(bodyGeometry(p), bodyColor, true));

  // ---------- eyes ----------
  const er = species === "goldfish" ? 0.058 : species === "tetra" ? 0.045 : 0.04;
  const et = 0.85;
  const ez = -half + et * p.len;
  const ew = sample(p.w, p.t, et);
  const ey = sample(p.h, p.t, et) * 0.28 + (p.y ? sample(p.y, p.t, et) : 0);
  parts.push(...eye(ew * 0.8, ey, ez, er), ...eye(-ew * 0.8, ey, ez, er));
  if (species === "tetra") {
    const ring = paint(new THREE.TorusGeometry(er * 1.02, er * 0.22, 8, 16), (_x, _y, _z, o) => o.setHex(0x3fb8ff), true);
    ring.rotateY(Math.PI / 2);
    const r2 = ring.clone();
    ring.translate(ew * 0.86, ey, ez);
    r2.translate(-ew * 0.86, ey, ez);
    parts.push(ring, r2);
  }

  // helpers in body space
  const yAt = (t: number) => (p.y ? sample(p.y, p.t, t) : 0);
  const top = (t: number) => sample(p.h, p.t, t) + yAt(t);
  const bot = (t: number) => -sample(p.h, p.t, t) + yAt(t);
  const z = (t: number) => -half + t * p.len;
  const tz = -half + 0.07; // tail root, safely inside the peduncle
  let tailEnd = -half;
  const tail = (outline: P2[], c0 = f0, c1 = f1) => {
    for (const q of outline) tailEnd = Math.min(tailEnd, q[1]);
    return fin([0, tz], outline, c0, c1, 56);
  };
  // fins sit a hair off the mid-plane so overlapping membranes never z-fight
  const DX = 0.004;

  if (species === "betta") {
    // big rounded halfmoon tail
    parts.push(tail([[0.05, tz - 0.01], [0.3, -0.62], [0.56, -0.84], [0.52, -1.06], [0.28, -1.14], [0, -1.16], [-0.28, -1.14], [-0.52, -1.06], [-0.56, -0.84], [-0.3, -0.62], [-0.05, tz - 0.01]]));
    // tall flowing dorsal, swept back
    const dr: P2 = [top(0.4) - 0.04, z(0.4)];
    parts.push(place(fin(dr, [[top(0.56) - 0.03, z(0.56)], [top(0.52) + 0.1, z(0.5)], [top(0.38) + 0.3, z(0.32)], [top(0.22) + 0.36, z(0.14)], [top(0.16) + 0.2, z(0.07)], [top(0.17) - 0.02, z(0.17)]], f0, f1), dr, DX));
    // long anal fin flowing toward the tail
    const ar: P2 = [bot(0.5) + 0.04, z(0.5)];
    parts.push(place(fin(ar, [[bot(0.72) + 0.03, z(0.72)], [bot(0.66) - 0.14, z(0.62)], [bot(0.46) - 0.36, z(0.36)], [bot(0.26) - 0.42, z(0.12)], [bot(0.16) - 0.22, z(0.06)], [bot(0.16) + 0.02, z(0.17)]], f0, f1), ar, -DX));
    // soft ventral streamers (paired, splayed)
    const vr: P2 = [bot(0.72) + 0.03, z(0.72)];
    const vOut: P2[] = [[bot(0.77) + 0.01, z(0.77)], [bot(0.72) - 0.1, z(0.69)], [bot(0.7) - 0.27, z(0.6)], [bot(0.7) - 0.33, z(0.55)], [bot(0.7) - 0.27, z(0.56)], [bot(0.67) - 0.08, z(0.64)], [bot(0.67) + 0.02, z(0.68)]];
    parts.push(place(fin(vr, vOut, f0, f1, 24), vr, 0.02, 0, 0.18));
    parts.push(place(fin(vr, vOut, f0, f1, 24), vr, -0.02, 0, -0.18));
  } else if (species === "guppy") {
    // wide rounded delta tail
    parts.push(tail([[0.045, tz - 0.01], [0.2, -0.56], [0.38, -0.78], [0.42, -0.95], [0.3, -1.06], [0, -1.09], [-0.3, -1.06], [-0.42, -0.95], [-0.38, -0.78], [-0.2, -0.56], [-0.045, tz - 0.01]]));
    const dr: P2 = [top(0.45) - 0.03, z(0.45)];
    parts.push(place(fin(dr, [[top(0.56) - 0.02, z(0.56)], [top(0.47) + 0.1, z(0.42)], [top(0.32) + 0.17, z(0.2)], [top(0.24) + 0.1, z(0.15)], [top(0.28) - 0.01, z(0.28)]], f0, f1, 28), dr, DX));
    const ar: P2 = [bot(0.35) + 0.025, z(0.35)];
    parts.push(place(fin(ar, [[bot(0.44) + 0.01, z(0.44)], [bot(0.36) - 0.07, z(0.3)], [bot(0.27) - 0.06, z(0.2)], [bot(0.24) + 0.01, z(0.25)]], b0, f1, 20), ar, -DX));
  } else if (species === "tetra") {
    const clear0 = 0xe4ecef, clear1 = 0xf5f8fa;
    // small forked tail with rounded lobes
    parts.push(tail([[0.045, tz - 0.01], [0.12, -0.55], [0.2, -0.68], [0.17, -0.73], [0.09, -0.65], [0.0, -0.61], [-0.09, -0.65], [-0.17, -0.73], [-0.2, -0.68], [-0.12, -0.55], [-0.045, tz - 0.01]], 0xd94a52, clear1));
    const dr: P2 = [top(0.5) - 0.03, z(0.5)];
    parts.push(place(fin(dr, [[top(0.57) - 0.01, z(0.57)], [top(0.5) + 0.1, z(0.46)], [top(0.44) + 0.13, z(0.4)], [top(0.41) + 0.05, z(0.38)], [top(0.43) - 0.01, z(0.43)]], clear0, clear1, 20), dr, DX));
    const ar: P2 = [bot(0.3) + 0.03, z(0.3)];
    parts.push(place(fin(ar, [[bot(0.42) + 0.01, z(0.42)], [bot(0.36) - 0.07, z(0.34)], [bot(0.24) - 0.08, z(0.18)], [bot(0.17) - 0.03, z(0.14)], [bot(0.19) + 0.01, z(0.2)]], clear0, clear1, 20), ar, -DX));
  } else {
    // fancy double tail: two butterfly fans splayed into a soft V (only meet at the root)
    const out: P2[] = [[0.06, tz - 0.01], [0.3, -0.5], [0.5, -0.72], [0.46, -0.93], [0.26, -0.94], [0.1, -0.8], [0, -0.74], [-0.1, -0.8], [-0.26, -0.94], [-0.46, -0.93], [-0.5, -0.72], [-0.3, -0.5], [-0.06, tz - 0.01]];
    const tr: P2 = [0, tz];
    parts.push(place(tail(out), tr, 0, 0.32));
    parts.push(place(tail(out), tr, 0, -0.32));
    const dr: P2 = [top(0.5) - 0.05, z(0.5)];
    parts.push(place(fin(dr, [[top(0.7) - 0.02, z(0.7)], [top(0.62) + 0.15, z(0.58)], [top(0.46) + 0.3, z(0.38)], [top(0.3) + 0.28, z(0.18)], [top(0.24) + 0.1, z(0.15)], [top(0.3) - 0.02, z(0.3)]], f0, f1), dr, DX));
    const ar: P2 = [bot(0.25) + 0.04, z(0.25)];
    const aOut: P2[] = [[bot(0.34) + 0.01, z(0.34)], [bot(0.28) - 0.12, z(0.2)], [bot(0.2) - 0.18, z(0.06)], [bot(0.15) - 0.08, z(0.05)], [bot(0.15) + 0.01, z(0.16)]];
    parts.push(place(fin(ar, aOut, f0, f1, 24), ar, 0.02, 0, 0.28));
    parts.push(place(fin(ar, aOut, f0, f1, 24), ar, -0.02, 0, -0.28));
    const vr: P2 = [bot(0.65) + 0.04, z(0.65)];
    const vOut: P2[] = [[bot(0.71) + 0.01, z(0.71)], [bot(0.66) - 0.1, z(0.58)], [bot(0.62) - 0.15, z(0.48)], [bot(0.6) - 0.07, z(0.5)], [bot(0.59) + 0.01, z(0.59)]];
    parts.push(place(fin(vr, vOut, f0, f1, 20), vr, 0.03, 0, 0.45));
    parts.push(place(fin(vr, vOut, f0, f1, 20), vr, -0.03, 0, -0.45));
  }

  // ---------- pectoral fins: rooted inside the body, angled out & back ----------
  const pScale = species === "goldfish" ? 1.35 : species === "betta" ? 1.05 : species === "guppy" ? 0.7 : 0.62;
  const pc0 = species === "tetra" ? 0xe4ecef : f0;
  const pc1 = species === "tetra" ? 0xf5f8fa : f1;
  const pt = 0.68;
  const px = sample(p.w, p.t, pt) * 0.55;
  const py = bot(pt) * 0.4 + yAt(pt) * 0.6;
  for (const side of [1, -1]) {
    const g = pectoral(pScale, pc0, pc1);
    g.rotateX(0.35);
    g.rotateY(side * 0.6);
    g.translate(side * px, py, z(pt));
    const a = g.getAttribute("aPec") as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * side);
    pecParts.push(g);
  }

  // everything else gets aPec = 0, then merge into one geometry
  for (const g of parts) {
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "color") g.deleteAttribute(k);
    g.setAttribute("aPec", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count), 1));
  }
  const geo = mergeGeometries([...parts, ...pecParts], false)!;
  // center the model on its full length (nose → tail fin tip) so it turns around its middle
  geo.computeBoundingBox();
  const dz = -(geo.boundingBox!.max.z + geo.boundingBox!.min.z) / 2;
  geo.translate(0, 0, dz);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  const built = { geo, len: half - tailEnd, z0: half * 0.35 + dz, z1: tailEnd + dz, nose: half + dz, box: geo.boundingBox!.clone() };
  geoCache.set(key, built);
  return built;
}

const baseMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.75,
  metalness: 0,
  side: THREE.FrontSide,
});

/** Patch a material with the swim-wave vertex shader. Uniforms are per fish. */
function swimMaterial(u: FishUniforms) {
  const m = baseMaterial.clone();
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uPhase; uniform float uAmp; uniform float uPec; uniform float uZ0; uniform float uZ1;
        attribute float aPec;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        // body wave: 0 at the head, growing smoothly toward the tail tip
        float sw = clamp((uZ0 - position.z) / (uZ0 - uZ1), 0.0, 1.0);
        float sw2 = sw * sw;
        transformed.x += sin(uPhase - sw * 2.4) * uAmp * sw2;
        // pectoral flutter
        transformed.x += aPec * uPec * (0.5 + 0.5 * sin(uPhase * 0.8)) * 0.05;`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>
        {
          float nw = clamp((uZ0 - position.z) / (uZ0 - uZ1), 0.0, 1.0);
          // tilt normals with the local slope of the wave so shading follows the bend
          float slope = (cos(uPhase - nw * 2.4) * -2.4 * nw * nw + sin(uPhase - nw * 2.4) * 2.0 * nw) * uAmp / (uZ1 - uZ0);
          objectNormal.z -= slope * objectNormal.x;
        }`,
      );
  };
  m.customProgramCacheKey = () => "fishSwim";
  return m;
}

export function buildFish(species: SpeciesId, variant: string): FishModel {
  const b = buildGeometry(species, variant);
  const uniforms: FishUniforms = {
    uPhase: { value: 0 },
    uAmp: { value: 0.06 },
    uPec: { value: 1 },
    uZ0: { value: b.z0 },
    uZ1: { value: b.z1 },
  };
  const material = swimMaterial(uniforms);
  const root = new THREE.Group();
  const body = new THREE.Mesh(b.geo, material);
  // the wave displaces vertices a little beyond the static bounds
  body.frustumCulled = false;
  root.add(body);
  const s = SPECIES[species].size * 1.2;
  root.scale.setScalar(s);
  const bx = b.box;
  return {
    root, body, material, uniforms,
    length: PROFILES[species].len * s,
    total: b.len * s,
    noseZ: b.nose * s,
    radius: Math.max(bx.max.z, -bx.min.z, bx.max.x, -bx.min.x) * s,
    up: bx.max.y * s,
    down: -bx.min.y * s,
  };
}
