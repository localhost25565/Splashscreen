// Building blocks for the shrimp and snail models: colored blobs, limbs and spiral shells.
// Everything is vertex-colored and merged into a few meshes (no textures).
//   +Z = forward, +Y = up, +X = the animal's right. The origin sits on the ground, mid-length.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type V3 = [number, number, number];
/** a flat color, or a function of the *unit* shape position (a sphere's x/y/z are its normal; a limb's y runs -0.5..0.5) */
export type Paint = number | ((x: number, y: number, z: number, out: THREE.Color) => void);

const _c = new THREE.Color();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

export function lerpColor(a: number, b: number, t: number, out: THREE.Color) {
  return out.setHex(a).lerp(_c.setHex(b), THREE.MathUtils.clamp(t, 0, 1));
}

function colorize(g: THREE.BufferGeometry, unit: ArrayLike<number>, paint: Paint) {
  const n = g.getAttribute("position").count;
  const col = new Float32Array(n * 3);
  const fixed = typeof paint === "number" ? new THREE.Color(paint) : null;
  for (let i = 0; i < n; i++) {
    if (fixed) _c.copy(fixed);
    else (paint as Exclude<Paint, number>)(unit[i * 3], unit[i * 3 + 1], unit[i * 3 + 2], _c);
    col[i * 3] = _c.r;
    col[i * 3 + 1] = _c.g;
    col[i * 3 + 2] = _c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.deleteAttribute("uv");
  return g;
}

/** An ellipsoid at `c` with radii `r`, rotated by `rot` (radians, XYZ). */
export function blob(c: V3, r: V3, paint: Paint, rot: V3 = [0, 0, 0], seg: [number, number] = [10, 7]) {
  const g = new THREE.SphereGeometry(1, seg[0], seg[1]);
  const unit = Float32Array.from(g.getAttribute("position").array);
  _q.setFromEuler(_e.set(rot[0], rot[1], rot[2]));
  g.applyMatrix4(_m.compose(_p.set(c[0], c[1], c[2]), _q, _s.set(r[0], r[1], r[2])));
  return colorize(g, unit, paint);
}

/** A tapering tube from `a` (radius r0) to `b` (radius r1). */
export function limb(a: V3, b: V3, r0: number, r1: number, paint: Paint, seg = 5) {
  const g = new THREE.CylinderGeometry(r1, r0, 1, seg, 1);
  const unit = Float32Array.from(g.getAttribute("position").array);
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = Math.max(1e-5, dir.length());
  _q.setFromUnitVectors(_up, dir.divideScalar(len));
  g.applyMatrix4(_m.compose(_p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _s.set(1, len, 1)));
  return colorize(g, unit, paint);
}

/** A bendy tube through several points (r0 → r1 along the way). */
export function tube(pts: V3[], r0: number, r1: number, paint: Paint, seg = 5) {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const t0 = i / (pts.length - 1), t1 = (i + 1) / (pts.length - 1);
    out.push(limb(pts[i], pts[i + 1], THREE.MathUtils.lerp(r0, r1, t0), THREE.MathUtils.lerp(r0, r1, t1), paint, seg));
  }
  return out;
}

/**
 * Tag parts as a moving joint for the critter shader: rotate about (py, pz) with a phase offset.
 * kind 1 = walking leg, 2 = swimmeret paddle, 3 = antenna (sways about the vertical axis at pz).
 * Untagged parts get kind 0 and never move, so a whole animal merges into ONE mesh and its
 * limbs stay attached to the body (no detached or floor-clipping pieces).
 */
export function joint(parts: THREE.BufferGeometry[], kind: number, py: number, pz: number, phase = 0) {
  for (const g of parts) {
    const n = g.getAttribute("position").count;
    const a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) a.set([py, pz, phase, kind], i * 4);
    g.setAttribute("aJ", new THREE.BufferAttribute(a, 4));
  }
  return parts;
}

/** Merge parts into one mesh geometry (position / normal / color, plus joint tags when used). */
export function combine(parts: THREE.BufferGeometry[]) {
  const tagged = parts.some((g) => g.getAttribute("aJ"));
  const list = parts.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal" && k !== "color" && k !== "aJ") n.deleteAttribute(k);
    if (tagged && !n.getAttribute("aJ")) n.setAttribute("aJ", new THREE.BufferAttribute(new Float32Array(n.getAttribute("position").count * 4), 4));
    return n;
  });
  const m = mergeGeometries(list, false)!;
  for (const g of parts) g.dispose();
  return m;
}

/** Mirror helper: the same part on both sides (x and -x). */
export function pair(make: (side: 1 | -1) => THREE.BufferGeometry | THREE.BufferGeometry[]) {
  return ([1, -1] as const).flatMap((s) => make(s));
}

/** Cheap stable noise in 0..1 from a position (speckles, freckles). */
export function hash3(x: number, y: number, z: number) {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
}

// ------------------------------------------------------------------ spiral shells
export interface ShellSpec {
  /** whorls from the opening (k = 0) to the tip */
  turns: number;
  /** radius of the opening whorl (distance from the shell axis to the tube center) */
  r0: number;
  /** each full turn the whorl radius is multiplied by this (smaller = tighter coil) */
  shrink: number;
  /** tube radius at the opening */
  tube0: number;
  /** each full turn the tube radius is multiplied by this */
  tubeShrink: number;
  /** climb along the axis per whorl (0 = a flat coil) */
  rise: number;
  /** angle of the opening around the axis (radians) */
  phase?: number;
  /** +1 / -1: winding direction */
  dir?: 1 | -1;
  /** growth-line ridges: strength (fraction of tube radius) and count per whorl */
  ribs?: [number, number];
  /** colors: k = whorl 0..turns, phi = around the tube 0..2π, out = result */
  paint: (k: number, phi: number, out: THREE.Color) => void;
  /** color of the dark opening */
  inside: number;
  /** rings per whorl */
  steps?: number;
  /** points around the tube */
  radial?: number;
}

/**
 * A shell lofted along a spiral. Built in its own frame: u/v are the coil plane, w the axis.
 * `place` maps (u, v, w) into the animal's frame (a Matrix4 that must not mirror).
 */
export function spiralShell(s: ShellSpec, place: THREE.Matrix4) {
  const steps = Math.max(8, Math.round(s.turns * (s.steps ?? 14)));
  const radial = s.radial ?? 9;
  const dir = s.dir ?? 1;
  const phase = s.phase ?? 0;
  const ln = Math.log(s.shrink);
  const centerAt = (k: number, out: THREE.Vector3) => {
    const R = s.r0 * Math.pow(s.shrink, k);
    const th = phase + dir * k * Math.PI * 2;
    const axial = ln === 0 ? 0 : s.rise * s.r0 * ((Math.pow(s.shrink, k) - 1) / ln);
    return out.set(R * Math.cos(th), R * Math.sin(th), axial);
  };
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c0 = new THREE.Vector3(), c1 = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3();
  const color = new THREE.Color();
  const ks: number[] = [];
  for (let i = 0; i <= steps; i++) ks.push((i / steps) * s.turns);
  for (let i = 0; i <= steps; i++) {
    const k = ks[i];
    centerAt(k, c0);
    centerAt(Math.min(s.turns, k + 0.01), c1);
    if (i === steps) centerAt(k - 0.01, c1).sub(c0).negate().add(c0); // direction at the very end
    T.subVectors(c1, c0).normalize();
    // outward direction in the coil plane, made perpendicular to the path
    N.set(c0.x, c0.y, 0);
    if (N.lengthSq() < 1e-9) N.set(1, 0, 0);
    N.normalize();
    N.addScaledVector(T, -N.dot(T)).normalize();
    B.crossVectors(T, N).normalize();
    let tr = s.tube0 * Math.pow(s.tubeShrink, k);
    if (s.ribs) tr *= 1 + s.ribs[0] * Math.sin(k * s.ribs[1] * Math.PI * 2);
    if (i === steps) tr *= 0.05; // close the tip
    for (let j = 0; j < radial; j++) {
      const phi = (j / radial) * Math.PI * 2;
      const cx = Math.cos(phi), sy = Math.sin(phi);
      pos.push(c0.x + (N.x * cx + B.x * sy) * tr, c0.y + (N.y * cx + B.y * sy) * tr, c0.z + (N.z * cx + B.z * sy) * tr);
      s.paint(k, phi, color);
      col.push(color.r, color.g, color.b);
    }
  }
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j, b = i * radial + ((j + 1) % radial);
      idx.push(a, b, a + radial, b, b + radial, a + radial); // outward-facing
    }
  }
  // the opening: a dark disc at k = 0 (the animal's body fills it)
  const cc = pos.length / 3;
  centerAt(0, c0);
  pos.push(c0.x, c0.y, c0.z);
  color.setHex(s.inside);
  col.push(color.r, color.g, color.b);
  for (let j = 0; j < radial; j++) idx.push(cc, (j + 1) % radial, j);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.applyMatrix4(place);
  g.computeVertexNormals();
  return g;
}
