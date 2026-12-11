// Building blocks for the shrimp and snail models: colored blobs, limbs and spiral shells.
// Everything is vertex-colored and merged into a few meshes (no textures).
//   +Z = forward, +Y = up, +X = the animal's right. The origin sits on the ground, mid-length.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Euler, Float32BufferAttribute, MathUtils, Matrix4, Quaternion, SphereGeometry, TubeGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type V3 = [number, number, number];
/** a flat color, or a function of the *unit* shape position (a sphere's x/y/z are its normal; a limb's y runs -0.5..0.5) */
export type Paint = number | ((x: number, y: number, z: number, out: Color) => void);

const _c = new Color();
const _m = new Matrix4();
const _q = new Quaternion();
const _e = new Euler();
const _s = new Vector3();
const _p = new Vector3();
const _up = new Vector3(0, 1, 0);

// Builders ask for a rough shape (`seg`); these round it off so no pet shows flat facets or a cut-gem outline.
const ROUND = 1.8;
const around = (n: number, min: number) => Math.max(min, Math.round(n * ROUND));

export function lerpColor(a: number, b: number, t: number, out: Color) {
  return out.setHex(a).lerp(_c.setHex(b), MathUtils.clamp(t, 0, 1));
}

function colorize(g: BufferGeometry, unit: ArrayLike<number>, paint: Paint) {
  const n = g.getAttribute("position").count;
  const col = new Float32Array(n * 3);
  const fixed = typeof paint === "number" ? new Color(paint) : null;
  for (let i = 0; i < n; i++) {
    if (fixed) _c.copy(fixed);
    else (paint as Exclude<Paint, number>)(unit[i * 3], unit[i * 3 + 1], unit[i * 3 + 2], _c);
    col[i * 3] = _c.r;
    col[i * 3 + 1] = _c.g;
    col[i * 3 + 2] = _c.b;
  }
  g.setAttribute("color", new BufferAttribute(col, 3));
  g.deleteAttribute("uv");
  return g;
}

/** An ellipsoid at `c` with radii `r`, rotated by `rot` (radians, XYZ). */
export function blob(c: V3, r: V3, paint: Paint, rot: V3 = [0, 0, 0], seg: [number, number] = [10, 7]) {
  const g = new SphereGeometry(1, around(seg[0], 12), around(seg[1], 9));
  const unit = Float32Array.from(g.getAttribute("position").array);
  _q.setFromEuler(_e.set(rot[0], rot[1], rot[2]));
  g.applyMatrix4(_m.compose(_p.set(c[0], c[1], c[2]), _q, _s.set(r[0], r[1], r[2])));
  return colorize(g, unit, paint);
}

/** A tapering tube from `a` (radius r0) to `b` (radius r1). */
export function limb(a: V3, b: V3, r0: number, r1: number, paint: Paint, seg = 5) {
  const g = new CylinderGeometry(r1, r0, 1, around(seg, 9), 1);
  const unit = Float32Array.from(g.getAttribute("position").array);
  const dir = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = Math.max(1e-5, dir.length());
  _q.setFromUnitVectors(_up, dir.divideScalar(len));
  g.applyMatrix4(_m.compose(_p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _s.set(1, len, 1)));
  return colorize(g, unit, paint);
}

/**
 * One soft, tapering tube curving through several points (r0 → r1), with a rounded tip: no joints or kinks, for
 * feelers, antennae and the siphon.
 */
export function tube(pts: V3[], r0: number, r1: number, paint: Paint, seg = 5) {
  const curve = new CatmullRomCurve3(pts.map((p) => new Vector3(...p)));
  const rings = (pts.length - 1) * 8;
  const radial = around(seg, 9);
  const g = new TubeGeometry(curve, rings, 1, radial, false);
  const pos = g.getAttribute("position") as BufferAttribute;
  const unit = new Float32Array(pos.count * 3);
  const centre = new Vector3();
  // the tube comes with radius 1: pull every ring in to its tapered size
  for (let i = 0; i <= rings; i++) {
    curve.getPointAt(i / rings, centre);
    const r = MathUtils.lerp(r0, r1, i / rings);
    for (let j = 0; j <= radial; j++) {
      const v = i * (radial + 1) + j;
      _p.fromBufferAttribute(pos, v).sub(centre);
      unit.set([_p.x, i / rings - 0.5, _p.z], v * 3);
      _p.multiplyScalar(r).add(centre);
      pos.setXYZ(v, _p.x, _p.y, _p.z);
    }
  }
  const tip = pts[pts.length - 1];
  return [colorize(g, unit, paint), blob(tip, [r1, r1, r1], paint, [0, 0, 0], [7, 5])];
}

/**
 * Tag parts as a moving joint for the critter shader: rotate about (py, pz) with a phase offset.
 * kind 1 = walking leg, 2 = swimmeret paddle, 3 = antenna (sways about the vertical axis at pz).
 * Untagged parts get kind 0 and never move, so a whole animal merges into ONE mesh and its
 * limbs stay attached to the body (no detached or floor-clipping pieces).
 */
export function joint(parts: BufferGeometry[], kind: number, py: number, pz: number, phase = 0) {
  for (const g of parts) {
    const n = g.getAttribute("position").count;
    const a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) a.set([py, pz, phase, kind], i * 4);
    g.setAttribute("aJ", new BufferAttribute(a, 4));
  }
  return parts;
}

/** Merge parts into one mesh geometry (position / normal / color, plus joint tags when used). */
export function combine(parts: BufferGeometry[]) {
  const tagged = parts.some((g) => g.getAttribute("aJ"));
  const list = parts.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal" && k !== "color" && k !== "aJ") n.deleteAttribute(k);
    if (tagged && !n.getAttribute("aJ")) n.setAttribute("aJ", new BufferAttribute(new Float32Array(n.getAttribute("position").count * 4), 4));
    return n;
  });
  const m = mergeGeometries(list, false)!;
  for (const g of parts) g.dispose();
  return m;
}

/** Mirror helper: the same part on both sides (x and -x). */
export function pair(make: (side: 1 | -1) => BufferGeometry | BufferGeometry[]) {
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
  paint: (k: number, phi: number, out: Color) => void;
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
export function spiralShell(s: ShellSpec, place: Matrix4) {
  const steps = Math.max(8, Math.round(s.turns * (s.steps ?? 14) * ROUND));
  const radial = around(s.radial ?? 9, 16);
  const dir = s.dir ?? 1;
  const phase = s.phase ?? 0;
  const ln = Math.log(s.shrink);
  const centerAt = (k: number, out: Vector3) => {
    const R = s.r0 * Math.pow(s.shrink, k);
    const th = phase + dir * k * Math.PI * 2;
    const axial = ln === 0 ? 0 : s.rise * s.r0 * ((Math.pow(s.shrink, k) - 1) / ln);
    return out.set(R * Math.cos(th), R * Math.sin(th), axial);
  };
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c0 = new Vector3(), c1 = new Vector3(), T = new Vector3(), N = new Vector3(), B = new Vector3();
  const color = new Color();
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
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.applyMatrix4(place);
  g.computeVertexNormals();
  return g;
}
