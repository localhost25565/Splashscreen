// The bedroom's furniture, built in code: a messy bed, a desk with a monitor, keyboard, mouse and laptop, an office
// chair, an open bookshelf, a four-door wardrobe, a closed door and a casement window.
// Each piece is built in its own frame: standing on y = 0, centred on x / z, its front facing +z (the wall pieces are
// in wall coordinates instead: u along the wall, v up, +z out into the room). room.ts places them from the floor plan.
// Hard-edged boxes for small bits, rounded boxes and smooth lofts for the soft parts, all vertex-coloured.
import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, MathUtils, Matrix4, PlaneGeometry, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { paint, type ColorFn } from "../models/geo";

/** a piece's geometry: `lit` is shaded by the room's lights, `glow` is unlit (screens, the view out of the window) */
export interface Part {
  lit: BufferGeometry[];
  /** screens and the like: unlit, and switched off at night (see Room.setTime) */
  glow?: BufferGeometry[];
  /** the soft light a glowing part casts round it: added on top of what it falls on (white = full, black = none) */
  pool?: BufferGeometry[];
}

/**
 * A soft pool of light lying flat (facing up) at the origin: w × d, brightest at (cx, cz) and fading out to nothing
 * by the edges. Drawn added on top of whatever it lies on, so only its brightness matters.
 */
export function lightPool(w: number, d: number, cx = 0, cz = 0) {
  return paint(new PlaneGeometry(w, d, 10, 8).rotateX(-Math.PI / 2), (x, _y, z, o) => {
    const r = Math.hypot((x - cx) / (w / 2), (z - cz) / (d / 2));
    o.setScalar(Math.pow(1 - MathUtils.smoothstep(r, 0, 1), 1.6));
  });
}

type V3 = [number, number, number];
const sstep = MathUtils.smoothstep;
export const col = (hex: number): ColorFn => (_x, _y, _z, o) => o.setHex(hex);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * Leave out the sides nobody can see (against a wall, on the floor): `drop` lists them as x / X (-x / +x side),
 * y / Y and z / Z. Works on a non-indexed geometry with normals; a rounded box loses that side and most of its bevel.
 */
const AXES: Record<string, [number, number, number]> = { x: [-1, 0, 0], X: [1, 0, 0], y: [0, -1, 0], Y: [0, 1, 0], z: [0, 0, -1], Z: [0, 0, 1] };
function cull(g: BufferGeometry, drop: string): BufferGeometry {
  if (!drop) return g;
  const dirs = [...drop].map((k) => AXES[k]);
  const n = g.getAttribute("normal") as BufferAttribute;
  const keep: number[] = [];
  for (let t = 0; t < n.count; t += 3) {
    let hidden = false;
    for (const [dx, dy, dz] of dirs) {
      let d = 0;
      for (let k = t; k < t + 3; k++) d += n.getX(k) * dx + n.getY(k) * dy + n.getZ(k) * dz;
      if (d / 3 > 0.55) hidden = true;
    }
    if (!hidden) keep.push(t, t + 1, t + 2);
  }
  const out = new BufferGeometry();
  for (const name of Object.keys(g.attributes)) {
    const a = g.getAttribute(name) as BufferAttribute, size = a.itemSize;
    const arr = new Float32Array(keep.length * size);
    keep.forEach((src, i) => {
      for (let c = 0; c < size; c++) arr[i * size + c] = a.array[src * size + c] as number;
    });
    out.setAttribute(name, new BufferAttribute(arr, size));
  }
  g.dispose();
  return out;
}

/** a hard-edged box with a faint top-to-bottom shade, so flat parts don't look like paper cut-outs */
export const box = (w: number, h: number, d: number, hex: number, x: number, y: number, z: number, drop = "") =>
  cull(paint(new BoxGeometry(w, h, d), (_x, py, _z, o) => o.setHex(hex).offsetHSL(0, 0, (py / Math.max(h, 0.6)) * 0.05)), drop).translate(x, y, z);

/** vertex colours on a geometry that keeps its own normals (a rounded box is already smooth) */
function shade(geo: BufferGeometry, fn: ColorFn): BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.getAttribute("position") as BufferAttribute;
  const c = new Float32Array(pos.count * 3);
  const o = new Color();
  for (let i = 0; i < pos.count; i++) {
    fn(pos.getX(i), pos.getY(i), pos.getZ(i), o);
    c[i * 3] = o.r;
    c[i * 3 + 1] = o.g;
    c[i * 3 + 2] = o.b;
  }
  g.setAttribute("color", new BufferAttribute(c, 3));
  if (g.getAttribute("uv")) g.deleteAttribute("uv");
  return g;
}

/** a soft-edged box (smooth normals round its edges), shaded a touch lighter toward the top */
export function rbox(w: number, h: number, d: number, r: number, hex: number, x: number, y: number, z: number, seg = 1, drop = "") {
  const g = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, Math.min(w, h, d) / 2 - 0.002));
  return cull(shade(g, (_x, py, _z, o) => o.setHex(hex).offsetHSL(0, 0, (py / Math.max(h, 0.6)) * 0.05)), drop).translate(x, y, z);
}

const _up = new Vector3(0, 1, 0);
/** a smooth round rod from a (radius r0) to b (radius r1) */
function bar(a: V3, b: V3, r0: number, r1: number, hex: number, seg = 10) {
  const A = new Vector3(...a), dir = new Vector3(...b).sub(A);
  const len = dir.length();
  const g = new CylinderGeometry(r1, r0, len, seg, 1);
  g.applyQuaternion(new Quaternion().setFromUnitVectors(_up, dir.normalize()));
  g.translate(A.x + (b[0] - a[0]) / 2, A.y + (b[1] - a[1]) / 2, A.z + (b[2] - a[2]) / 2);
  return paint(g, col(hex), true);
}

/** a smooth ellipsoid */
function ball(c: V3, r: V3, hex: number, seg: [number, number] = [14, 10]) {
  return paint(new SphereGeometry(1, seg[0], seg[1]).scale(...r).translate(...c), col(hex), true);
}

const xf = (list: BufferGeometry[], m: Matrix4) => {
  for (const g of list) g.applyMatrix4(m);
  return list;
};
const place = (x: number, y: number, z: number, ry = 0, rx = 0) =>
  new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeRotationY(ry)).multiply(new Matrix4().makeRotationX(rx));

/** a curved bar handle (a half ring), standing upright on a surface facing +z, or lying on its side */
function handle(x: number, y: number, z: number, upright: boolean, r = 0.55) {
  const g = new TorusGeometry(r, 0.075, 5, 8, Math.PI).rotateZ(-Math.PI / 2).rotateY(-Math.PI / 2).scale(1, 1, 0.45);
  if (!upright) g.rotateZ(Math.PI / 2);
  return paint(g.translate(x, y, z), col(0xc4c9cf), true);
}

/**
 * A potted plant standing at (x, y, z), s its size (1 = the one on the tank stand): a smooth terracotta pot with
 * dark soil, and leaves rising from the soil and arching outward, each turned so its broad face looks out. The leaves
 * are flattened ovals drawing in to a point, smooth-shaded, with their bases sunk in the soil so nothing floats.
 */
/** (`fine`: more segments for a plant seen up close) */
export function pottedPlant(x: number, y: number, z: number, s: number, leaves = 7, fine = false): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  const potH = 0.8 * s, rTop = 0.56 * s;
  out.push(paint(new CylinderGeometry(rTop, 0.41 * s, potH, 18), (_x, py, _z, o) => o.setHex(0xd8714a).offsetHSL(0, 0, py * 0.1), true).translate(x, y + potH / 2, z));
  out.push(paint(new CircleGeometry(rTop - 0.06 * s, 18).rotateX(-Math.PI / 2), col(0x3d2a1c)).translate(x, y + potH + 0.008, z)); // soil
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * Math.PI * 2 + 0.4, tall = i % 2 === 0;
    const len = (tall ? 1.25 : 1.0) * s, wid = (tall ? 0.36 : 0.32) * s, lean = tall ? 0.3 : 0.62;
    const g = fine ? new SphereGeometry(1, 16, 10) : new SphereGeometry(1, 10, 7);
    const p = g.getAttribute("position") as BufferAttribute;
    for (let k = 0; k < p.count; k++) {
      const t = (p.getY(k) + 1) / 2; // 0 at the base, 1 at the tip
      const w = 1 - 0.45 * MathUtils.smoothstep(t, 0.5, 1); // drawn in toward a soft, rounded tip
      // plump but flatter across x (its face looks along x, out from the stem once turned), arching outward as it rises
      p.setXYZ(k, p.getX(k) * w * wid * 0.62 + t * t * 0.32 * s, (p.getY(k) + 1) * len / 2, p.getZ(k) * w * wid);
    }
    g.rotateZ(-lean).rotateY(-a);
    // darker down in the pot, lighter toward the tip
    out.push(paint(g, (_x, py, _z, o) => o.setHex(tall ? 0x4c9a62 : 0x62b071).offsetHSL(0.01 * (py / len), 0, (py / len - 0.45) * 0.26), true).translate(x + Math.cos(a) * 0.07 * s, y + potH - 0.12 * s, z + Math.sin(a) * 0.07 * s));
  }
  return out;
}

// ------------------------------------------------------------------ penguin plush

/**
 * A cute, soft medium (about 30 cm) penguin plush, sitting on y = 0 and facing +z: chubby and pillowy (a huge round head on a
 * squashed body), charcoal and cream, with big glossy eyes, rosy cheeks, a tiny orange beak, a few tufts on its head, stubby
 * arms, round feet stuck out in front and a little cross stitched on its tummy. Every part is a soft ellipsoid shaded
 * from a lighter top to a deeper underside, and they all overlap, so nothing floats and nothing is hard-edged.
 */
export function penguin(): BufferGeometry[] {
  const CHAR = 0x3a3e4b, CREAM = 0xfbf7ef, ORANGE = 0xf7a93a;
  const blob = (c: V3, r: V3, hex: number, rot: V3 = [0, 0, 0], soft = 0.16) =>
    paint(new SphereGeometry(1, 28, 20).scale(...r).rotateX(rot[0]).rotateZ(rot[2]).translate(...c), (_x, py, _z, o) => o.setHex(hex).offsetHSL(0, 0, (py - c[1]) / (r[1] * 2 + 1e-3) * soft), true);
  const body: BufferGeometry[] = [
    blob([0, 0.95, -0.05], [1.22, 1.05, 1.06], CHAR), // squashed, plump body
    blob([0, 0.88, 0.62], [0.86, 0.86, 0.55], CREAM, [0, 0, 0], 0.12), // round cream tummy
    blob([-1.3, 1.05, 0.18], [0.3, 0.58, 0.4], CHAR, [0, 0, 0.45]), // stubby arms
    blob([1.3, 1.05, 0.18], [0.3, 0.58, 0.4], CHAR, [0, 0, -0.45]),
    blob([-0.58, 0.15, 1.15], [0.47, 0.17, 0.62], ORANGE, [-0.12, 0, 0], 0.1), // round feet stuck out in front
    blob([0.58, 0.15, 1.15], [0.47, 0.17, 0.62], ORANGE, [-0.12, 0, 0], 0.1),
  ];
  for (const sx of [-1, 1]) for (const t of [-1, 0, 1]) body.push(blob([sx * 0.58 + t * 0.24, 0.17, 1.72 - Math.abs(t) * 0.05], [0.13, 0.1, 0.16], ORANGE, [0, 0, 0], 0.1)); // toe bumps
  // the little cross stitched on the tummy
  for (const a of [Math.PI / 4, -Math.PI / 4]) body.push(paint(new BoxGeometry(0.3, 0.05, 0.04).rotateZ(a).translate(0, 0.78, 1.15), col(0x7a5546)));
  // the head, tilted a touch to one side like a plush leaning its head
  const head: BufferGeometry[] = [
    blob([0, 2.32, 0], [1.44, 1.2, 1.24], CHAR), // huge round head
    blob([0, 2.12, 0.7], [1.12, 0.9, 0.66], CREAM, [0, 0, 0], 0.12), // cream face
    blob([-0.57, 2.3, 1.2], [0.15, 0.19, 0.08], 0x15161b, [0, 0, 0], 0.05), // big glossy eyes
    blob([0.57, 2.3, 1.2], [0.15, 0.19, 0.08], 0x15161b, [0, 0, 0], 0.05),
    blob([-0.52, 2.39, 1.26], [0.055, 0.065, 0.03], 0xffffff, [0, 0, 0], 0),
    blob([0.62, 2.39, 1.26], [0.055, 0.065, 0.03], 0xffffff, [0, 0, 0], 0),
    blob([-0.5, 2.2, 1.27], [0.025, 0.03, 0.02], 0xffffff, [0, 0, 0], 0),
    blob([0.64, 2.2, 1.27], [0.025, 0.03, 0.02], 0xffffff, [0, 0, 0], 0),
    blob([-0.8, 1.98, 1.08], [0.21, 0.13, 0.05], 0xf5a3a9, [0, 0, 0], 0.05), // rosy cheeks
    blob([0.8, 1.98, 1.08], [0.21, 0.13, 0.05], 0xf5a3a9, [0, 0, 0], 0.05),
    blob([0, 2.02, 1.32], [0.26, 0.14, 0.18], ORANGE, [0, 0, 0], 0.1), // tiny beak
    blob([0, 3.45, 0.12], [0.13, 0.22, 0.11], CHAR, [0, 0, 0], 0.1), // a few soft tufts on top
    blob([-0.24, 3.38, 0.06], [0.12, 0.2, 0.1], CHAR, [0, 0, 0.45], 0.1),
    blob([0.24, 3.38, 0.06], [0.12, 0.2, 0.1], CHAR, [0, 0, -0.45], 0.1),
  ];
  const tilt = new Matrix4().makeTranslation(0, 1.75, 0).multiply(new Matrix4().makeRotationZ(0.07)).multiply(new Matrix4().makeTranslation(0, -1.75, 0));
  return [...body, ...xf(head, tilt)];
}

// ------------------------------------------------------------------ bed

/**
 * A low wooden platform bed on grey feet, headboard at -z: white sheet, two pillows (one shoved askew) and a red duvet
 * left unmade: rumpled, lumped up, hanging unevenly and thrown back in a roll on the open (-x) side.
 */
export function bed(): Part[] {
  const BW = 12.8, BL = 19.5, hz = BL / 2, WOOD = 0xdba15c;
  const frame: BufferGeometry[] = [];
  // (its +x side stands against a wall and its head against another: those sides, and the undersides, are left out)
  for (const sz of [-1, 1]) frame.push(rbox(1.2, 1.1, 1.2, 0.15, 0xc3ccd4, -(BW / 2 - 1.4), 0.55, sz * (hz - 1.6), 1, "yY")); // feet (open side)
  frame.push(rbox(BW, 1.5, BL - 0.7, 0.2, WOOD, 0, 1.75, 0.35, 1, "yX")); // base
  frame.push(rbox(BW, 8.2, 0.7, 0.2, WOOD, 0, 5.0, -hz + 0.35, 1, "zy")); // headboard
  const mW = BW - 1.0, mL = BL - 1.6, mz = 0.45, yT = 4.6; // mattress, its top at yT
  frame.push(rbox(mW, 2.1, mL, 0.5, 0xeef1f5, 0, yT - 1.05, mz, 1, "yX")); // (mostly under the duvet: one bevel step is plenty)

  // pillows: puffy in the middle, thin at the edges; propped against the headboard
  const pillow = (w: number, h: number, d: number) => {
    const g = new SphereGeometry(1, 28, 18);
    const p = g.getAttribute("position") as BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ax = Math.sign(x) * Math.abs(x) ** 0.35, az = Math.sign(z) * Math.abs(z) ** 0.35;
      const edge = Math.max(Math.abs(ax), Math.abs(az));
      p.setXYZ(i, (ax * w) / 2, ((y * h) / 2) * (1 - 0.75 * edge ** 5), (az * d) / 2);
    }
    return paint(g, (_x, y, _z, o) => o.setHex(0xf6f7f9).offsetHSL(0, 0, y * 0.03 - 0.02), true);
  };
  const soft: BufferGeometry[] = [];
  // propped up against the headboard, side by side, as slept on: the left one slumped lower and turned a little, the right
  // one standing straighter, the two overlapping at the middle (each leans back from the mattress, its top on the headboard)
  // (tilting by +rx lifts the -z end, the top, back against the headboard and turns the face up and out: each sits with its
  // lower edge on the mattress and its top edge on the headboard, so none floats)
  const lean = (x: number, tilt: number, yaw: number) => {
    const d = 3.4, headFace = -hz + 0.7;
    return pillow(4.8, 1.5, d).applyMatrix4(place(x, yT + (d / 2) * Math.sin(tilt) - 0.02, headFace + (d / 2) * Math.cos(tilt) + 0.12, yaw, tilt));
  };
  soft.push(lean(-2.55, 0.7, 0.2), lean(2.4, 1.05, -0.08));
  soft.push(...penguin().map((g) => g.applyMatrix4(place(4.6, yT + 0.5, 6.9, -Math.PI / 2, -0.04)))); // at the foot, back to the wall (+x side), looking out into the room

  // the duvet: one sheet draped over the mattress, its hem hanging over the open side and the foot (on the wall side it
  // stops just past the rounded edge: nobody sees down there)
  const hx = mW / 2 + 0.1, zFoot = mz + mL / 2 + 0.1, top = yT + 0.3, O = 2.8;
  const sMin = -hx - O, sMax = hx + 0.9;
  const zStart = (x: number) => -hz + 4.4 + 3.4 * sstep(-x, -hx * 0.1, hx); // thrown back further on the open side
  const lumps: [number, number, number, number][] = [[-1.4, 1.2, 2.3, 0.95], [2.6, 4.8, 1.9, 0.55], [-3.4, -0.6, 1.5, 0.5], [1.2, -2.6, 1.7, 0.45], [-0.6, 6.6, 1.6, 0.35]];
  const crease = (x: number, z: number) => {
    let h = 0.1 * Math.sin(x * 1.3 + z * 0.55) + 0.07 * Math.sin(z * 1.9 - x * 0.7 + 1.3) + 0.05 * Math.sin(x * 2.7 + z * 2.1);
    for (const [lx, lz, r, a] of lumps) h += a * Math.exp(-((x - lx) ** 2 + (z - lz) ** 2) / (r * r));
    return h;
  };
  const NS = 26, NT = 32;
  const sheet = new PlaneGeometry(1, 1, NS, NT);
  const sp = sheet.getAttribute("position") as BufferAttribute;
  const sc = new Float32Array(sp.count * 3);
  const c = new Color(), RED = new Color(0xc23b31), LIGHT = new Color(0xec6b5b), DEEP = new Color(0x6e1d18);
  for (let i = 0; i < sp.count; i++) {
    const u = sp.getX(i) + 0.5, t = 0.5 - sp.getY(i);
    const s = sMin + u * (sMax - sMin);
    const z = MathUtils.lerp(zStart(MathUtils.clamp(s, -hx, hx)), zFoot + O, t);
    const ox = Math.max(0, Math.abs(s) - hx), oz = Math.max(0, z - zFoot);
    const r = Math.hypot(ox, oz);
    // the hem hangs further in some places than others
    const hem = 2.3 + 0.45 * Math.sin(z * 0.8 + s * 0.6) + 0.35 * Math.sin(s * 1.7 - z * 0.4);
    const rr = Math.min(r, hem);
    let X = s, Y = top, Z = z, drop = 0;
    if (r > 1e-4) {
      const k = 0.55, arc = (k * Math.PI) / 2;
      let out: number;
      if (rr < arc) {
        out = k * Math.sin(rr / k);
        drop = k * (1 - Math.cos(rr / k));
      } else {
        out = k + (rr - arc) * 0.12;
        drop = k + (rr - arc);
      }
      if (ox > 0) X = Math.sign(s) * (hx + (ox / r) * out);
      if (oz > 0) Z = zFoot + (oz / r) * out;
      Y = top - drop;
    }
    const onTop = 1 - sstep(r, 0, 0.6);
    const w = crease(s, z) * onTop;
    Y += w;
    // soft folds down the hanging part
    const fold = 0.12 * Math.sin((ox > 0 ? z : s) * 2.2 + s) * sstep(drop, 0.3, 1.2);
    if (ox > 0) X += Math.sign(s) * fold;
    if (oz > 0) Z += fold;
    sp.setXYZ(i, X, Y, Z);
    // light on the lumps and ridges, dark in the creases, and darker down the hanging sides
    const ridge = w - 0.6 * crease(s + 0.35, z + 0.35) * onTop; // facing the light (from the head) or away from it
    c.copy(RED).lerp(ridge > 0 ? LIGHT : DEEP, MathUtils.clamp(Math.abs(ridge) * 1.1, 0, 0.7));
    c.lerp(DEEP, 0.45 * sstep(drop, 0.4, 2.4));
    sc.set([c.r, c.g, c.b], i * 3);
  }
  sheet.setAttribute("color", new BufferAttribute(sc, 3));
  sheet.deleteAttribute("uv");
  sheet.computeVertexNormals();
  soft.push(sheet.toNonIndexed());

  // the thrown-back edge rolls over on itself, and runs down the side where it hangs
  const rollPts: Vector3[] = [];
  for (let k = 0; k <= 10; k++) {
    const x = MathUtils.lerp(hx + 0.25, -hx, k / 10);
    rollPts.push(new Vector3(x, top + 0.2 + crease(x, zStart(x)) * 0.3 + 0.08 * Math.sin(k * 1.9), zStart(x) + 0.32));
  }
  const zs = zStart(-hx) + 0.32;
  rollPts.push(new Vector3(-hx - 0.5, top - 0.35, zs + 0.05), new Vector3(-hx - 0.72, top - 1.4, zs + 0.15), new Vector3(-hx - 0.8, top - 2.1, zs + 0.25));
  const roll = new TubeGeometry(new CatmullRomCurve3(rollPts, false, "centripetal"), 24, 0.42, 7, false);
  soft.push(paint(roll, (_x, y, _z, o) => o.setHex(0xd9574a).offsetHSL(0, 0, (y - top) * 0.06), true));
  const end = rollPts[rollPts.length - 1];
  soft.push(ball([end.x, end.y, end.z], [0.42, 0.42, 0.42], 0xa8392f, [10, 8])); // closes the roll's hanging end
  return [{ lit: frame }, { lit: soft }];
}

// ------------------------------------------------------------------ desk + computer

/**
 * The monitor's desktop: a blocky voxel landscape (a sky with square clouds, stepped grass-and-dirt hills, square
 * trees, a strip of water and a grassy ledge in front), with a slim taskbar.
 */
function wallpaper(w: number, h: number): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  // a flat rectangle from (x0, y0) to (x1, y1) in screen units: all on one plane, each drawn over the ones before it
  // (the glow mesh draws in order without writing depth, so stacked layers can't flicker)
  const rect = (x0: number, y0: number, x1: number, y1: number, hex: number, fn?: ColorFn) =>
    out.push(paint(new PlaneGeometry(x1 - x0, y1 - y0), fn ?? col(hex)).translate((x0 + x1) / 2, (y0 + y1) / 2, 0));
  const L = -w / 2, R = w / 2, B = -h / 2, T = h / 2;
  rect(L, B, R, T, 0, (_x, y, _z, o) => o.setHex(0x5c9de6).lerp(new Color(0xb5dcf7), sstep(-y, -h / 2, h / 2)));
  for (const [cx, cy, cw] of [[-1.7, 1.2, 0.8], [0.6, 1.35, 1.0], [2.0, 1.05, 0.6]] as const) {
    rect(cx - cw / 2, cy, cx + cw / 2, cy + 0.12, 0xffffff);
    rect(cx - cw / 4, cy + 0.12, cx + cw / 5, cy + 0.2, 0xffffff);
  }
  // far hills: columns of dirt stepped in whole blocks, each capped with grass
  const B0 = 0.14;
  for (let x = L, i = 0; x < R - 1e-3; x += B0, i++) {
    const top = -0.15 + Math.round((0.35 * Math.sin(i * 0.45) + 0.2 * Math.sin(i * 1.3 + 1)) / B0) * B0 * 0.6;
    rect(x, -0.75, x + B0, top - 0.05, 0x8b5a2b);
    rect(x, top - 0.05, x + B0, top, 0x6fbf3a);
  }
  // square trees on the hills
  for (const [tx, ty, s] of [[-2.1, 0.0, 1.1], [-0.9, -0.1, 0.9], [0.9, 0.05, 1.0], [2.3, -0.05, 1.2]] as const) {
    rect(tx - 0.05 * s, ty - 0.1, tx + 0.05 * s, ty + 0.45 * s, 0x5b3b1d);
    rect(tx - 0.32 * s, ty + 0.3 * s, tx + 0.32 * s, ty + 0.62 * s, 0x3f8f2a);
    rect(tx - 0.2 * s, ty + 0.62 * s, tx + 0.2 * s, ty + 0.78 * s, 0x58a83a);
  }
  rect(L, -0.85, R, -0.7, 0x3d7fd6); // water
  // the grassy ledge in front, stepped down toward the right, with its dirt face
  for (const [x0, x1, top] of [[L, -1.2, -0.8], [-1.2, 0.4, -0.95], [0.4, R, -1.1]] as const) {
    rect(x0, B, x1, top - 0.1, 0x7a4f26);
    rect(x0, top - 0.1, x1, top, 0x7cc943);
  }
  rect(L, B, R, B + 0.2, 0x14243a); // taskbar
  rect(L + 0.06, B + 0.04, L + 0.18, B + 0.16, 0x63c1f0);
  return out;
}

/** the laptop's screen: an editor with a few lines of coloured code */
function editor(w: number, h: number): BufferGeometry[] {
  const out: BufferGeometry[] = [paint(new PlaneGeometry(w, h), col(0x1f2433))];
  const hues = [0x7fd6a0, 0xf2c14e, 0x82aaff, 0xff8f7a, 0xc8ccd8];
  for (let i = 0; i < 9; i++) {
    const indent = (i % 4 === 0 ? 0 : i % 3 === 0 ? 0.5 : 0.25), len = 0.5 + hash(i + 3) * (w * 0.55);
    out.push(paint(new PlaneGeometry(len, 0.09), col(hues[i % hues.length])).translate(-w / 2 + 0.25 + indent + len / 2, h / 2 - 0.25 - i * 0.2, 0));
  }
  return out;
}

/**
 * A writing desk: a light wood top on a dark leg panel and a three-drawer pedestal (right). On it, an open laptop in
 * the middle with the keyboard and the mouse on its pad in one row in front, one monitor on the left angled toward the
 * chair, and a phone.
 */
export function desk(): Part[] {
  const L = 14.8, Dp = 6.7, H = 7.5, TOP = 0xf2c37a, BODY = 0x6c2f2b, DRAWER = 0xf2bf5e;
  // (its back is to the wall: backs and undersides are left out)
  const body: BufferGeometry[] = [
    rbox(L, 0.4, Dp, 0.1, TOP, 0, H - 0.2, 0, 1, "z"),
    rbox(0.45, H - 0.4, Dp - 0.4, 0.06, BODY, -L / 2 + 0.4, (H - 0.4) / 2, 0, 1, "yzY"),
    rbox(4.5, H - 0.4, Dp - 0.4, 0.06, BODY, L / 2 - 2.55, (H - 0.4) / 2, 0, 1, "yzY"),
    rbox(L - 5.4, 3.2, 0.3, 0.05, BODY, -2.3, H - 2.0, -Dp / 2 + 0.45, 1, "zY"), // modesty panel
  ];
  for (let i = 0; i < 3; i++) {
    const y = 1.25 + i * 2.25;
    body.push(rbox(4.1, 2.05, 0.2, 0.06, DRAWER, L / 2 - 2.55, y, Dp / 2 - 0.1, 1, "z"));
    body.push(rbox(1.3, 0.16, 0.16, 0.05, 0x3b2220, L / 2 - 2.55, y + 0.55, Dp / 2 + 0.05));
  }

  const y0 = H; // the desk top
  // monitor on the left, low on a short neck and turned toward the chair: oval foot, neck and a slim black screen
  const mon: BufferGeometry[] = [
    ball([0, 0.08, 0.15], [1.5, 0.1, 1.0], 0x24272d, [18, 6]),
    rbox(0.55, 1.6, 0.28, 0.1, 0x2b2e35, 0, 0.85, -0.2),
    rbox(5.4, 3.25, 0.32, 0.12, 0x1a1c21, 0, 2.4, -0.05),
  ];
  const monGlow = wallpaper(5.6, 3.2).map((g) => g.scale(0.89, 0.89, 1).translate(0, 2.42, 0.14));
  const monAt = place(-4.8, y0, -1.15, 0.7);
  xf(mon, monAt);
  xf(monGlow, monAt);

  // keyboard and mouse pad in one row, centred in front of the laptop
  const kx = -1.4, kz = 1.3, mx = 2.6, mz = 1.3;
  const keys: BufferGeometry[] = [rbox(4.7, 0.2, 1.55, 0.08, 0x30343c, kx, y0 + 0.1, kz, 1, "y")];
  for (let r = 0; r < 4; r++) for (let k = 0; k < 14; k++) keys.push(box(0.24, 0.1, 0.24, 0xd9dde2, kx - 1.95 + k * 0.3, y0 + 0.24, kz - 0.5 + r * 0.3, "yxX")); // (sides face the next key)
  keys.push(box(1.9, 0.1, 0.24, 0xd9dde2, kx, y0 + 0.24, kz - 0.5 + 4 * 0.3 - 0.02, "y"));
  keys.push(rbox(2.3, 0.06, 2.0, 0.05, 0x263247, mx, y0 + 0.03, mz, 1, "y")); // mouse pad
  keys.push(ball([mx, y0 + 0.16, mz + 0.05], [0.32, 0.2, 0.5], 0xe9ecef, [12, 8]));
  keys.push(box(0.03, 0.04, 0.3, 0x9aa0a8, mx, y0 + 0.34, mz - 0.2)); // the split between its buttons

  // laptop, open, in the middle at the back
  const lap: BufferGeometry[] = [rbox(3.6, 0.16, 2.5, 0.07, 0xb9c0c8, 0, 0.08, 0)];
  lap.push(box(3.1, 0.02, 1.1, 0x2b2f36, 0, 0.17, -0.4), box(1.1, 0.02, 0.7, 0xa3abb4, 0, 0.17, 0.75));
  const lid = [rbox(3.6, 2.4, 0.12, 0.06, 0xb0b7bf, 0, 1.2, 0)];
  const lidGlow = editor(3.3, 2.1).map((g) => g.translate(0, 1.25, 0.08));
  const hinge = place(0, 0.14, -1.2, 0, -0.3);
  xf(lid, hinge);
  xf(lidGlow, hinge);
  lap.push(...lid);
  const lapAt = place(0, y0, -1.45);
  xf(lap, lapAt);
  xf(lidGlow, lapAt);

  // a phone lying face up: a slim rounded slab with a dark glass face, a lighter lock-screen strip and a small camera bump at its far corner
  const px = 5.6, pz = -1.5, pa = -0.35;
  const phone: BufferGeometry[] = [
    rbox(0.62, 0.07, 1.28, 0.1, 0xcfd3d8, 0, 0.035, 0, 2, "y"),
    rbox(0.56, 0.02, 1.2, 0.08, 0x0c0d10, 0, 0.075, 0, 2, "y"),
    box(0.36, 0.01, 0.1, 0x5d6b82, 0, 0.09, -0.3),
    box(0.2, 0.01, 0.2, 0x3d5a80, 0, 0.09, 0.05),
    paint(new CylinderGeometry(0.035, 0.035, 0.02, 10), col(0x1b1d22), true).translate(0, 0.085, -0.56),
  ];
  xf(phone, place(px, y0, pz, pa));
  // the screens' light on the desk top round them
  // (each screen throws its own pool forward from its face, brightest right under the screen and fading toward the chair: the
  // monitor's turned toward the chair, the laptop's faces front. A pool under the middle read as light from below.)
  const pool = [
    lightPool(7.5, 5.6, 0, -0.6).rotateY(0.7).translate(-4.8 + 1.3, y0 + 0.02, -1.15 + 1.65), // monitor
    lightPool(6.2, 4.4, 0, -0.5).translate(0, y0 + 0.02, -1.45 + 1.5), // laptop
  ];
  return [{ lit: body }, { lit: mon, glow: monGlow }, { lit: [...keys, ...phone] }, { lit: lap, glow: lidGlow, pool }];
}

// ------------------------------------------------------------------ office chair

/** A swivel office chair: five-star base on casters, gas lift, a cushioned seat, a tall curved back and armrests. */
export function chair(): Part[] {
  const DARK = 0x2a2e35, SEAT = 0x3c4656, out: BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3, ex = Math.cos(a) * 2.5, ez = Math.sin(a) * 2.5;
    out.push(bar([0, 1.0, 0], [ex, 0.62, ez], 0.24, 0.16, DARK, 8));
    out.push(ball([ex, 0.3, ez], [0.3, 0.3, 0.3], 0x1b1d22, [7, 5]));
    out.push(bar([ex, 0.62, ez], [ex, 0.35, ez], 0.08, 0.08, DARK, 6));
  }
  out.push(bar([0, 0.8, 0], [0, 2.2, 0], 0.4, 0.3, DARK, 12)); // shroud
  out.push(bar([0, 2.1, 0], [0, 3.9, 0], 0.18, 0.18, 0xa3abb5, 10)); // gas lift
  out.push(rbox(2.4, 0.3, 2.2, 0.1, DARK, 0, 3.95, 0)); // seat plate
  out.push(rbox(4.8, 0.9, 4.6, 0.42, SEAT, 0, 4.45, 0.1, 2));
  out.push(bar([0, 3.9, -1.0], [0, 4.7, -2.4], 0.22, 0.2, DARK, 8)); // spine
  out.push(bar([0, 4.6, -2.4], [0, 6.0, -2.55], 0.2, 0.2, DARK, 8));
  const back = rbox(4.4, 6.2, 0.85, 0.4, SEAT, 0, 0, 0, 2).applyMatrix4(place(0, 8.4, -2.55, 0, -0.12));
  out.push(back);
  for (const s of [-1, 1]) {
    out.push(bar([s * 2.0, 4.6, -0.4], [s * 2.35, 6.3, -0.3], 0.13, 0.13, DARK, 8));
    out.push(bar([s * 1.4, 4.2, -0.4], [s * 2.05, 4.65, -0.4], 0.12, 0.12, DARK, 8));
    out.push(rbox(0.65, 0.3, 2.5, 0.12, 0x1f2228, s * 2.35, 6.45, -0.2));
  }
  return [{ lit: out }];
}

// ------------------------------------------------------------------ bookshelf

/** An open light-wood bookshelf on little casters, as tall as the wardrobe: shelves of books, a storage box, a fish-food tub and plants. */
export function shelf(H = 19.5): Part[] {
  const W = 10, Dp = 4.2, WOOD = 0xe6b26a, out: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    out.push(rbox(0.45, H - 0.6, Dp, 0.08, WOOD, s * (W / 2 - 0.225), 0.6 + (H - 0.6) / 2, 0, 1, "z"));
    for (const zz of [-1, 1]) {
      out.push(ball([s * (W / 2 - 0.5), 0.26, zz * (Dp / 2 - 0.5)], [0.26, 0.26, 0.26], 0x2b2e35, [8, 6]));
      out.push(box(0.5, 0.18, 0.5, 0x555b63, s * (W / 2 - 0.5), 0.56, zz * (Dp / 2 - 0.5)));
    }
  }
  const boards = Array.from({ length: 6 }, (_, k) => MathUtils.lerp(0.85, H - 0.15, k / 5));
  boards.forEach((y, k) => out.push(rbox(k === 5 ? W + 0.2 : W - 0.8, 0.4, Dp, 0.08, WOOD, 0, y, 0, 1, "z")));
  out.push(box(W - 0.9, H - 1.0, 0.15, 0xcf9a55, 0, 0.6 + (H - 1.0) / 2, -Dp / 2 + 0.1, "z")); // back

  const PAL = [0xe0584d, 0x3f7fc4, 0xf2c14e, 0x5aa86b, 0x8e5bb5, 0xf2793a, 0x4aa3a0, 0xd9a0b8, 0xf4efe2];
  // a row of standing books from x0 to x1 on the board whose top is at y
  // (their spines line up at the front; bottoms, and sides pressed against a book at least as tall, are left out)
  const books = (x0: number, x1: number, y: number, seed: number) => {
    const row: { x: number; w: number; h: number; d: number }[] = [];
    for (let x = x0, i = 0; x < x1 - 0.35; i++) {
      const w = 0.32 + hash(seed + i * 7) * 0.28;
      row.push({ x, w, h: 2.0 + hash(seed + i * 13) * 0.9, d: 2.7 + hash(seed + i * 5) * 0.5 });
      x += w + 0.03;
    }
    row.forEach((b, i) => {
      const drop = "y" + (i > 0 && row[i - 1].h >= b.h ? "x" : "") + (i + 1 < row.length && row[i + 1].h >= b.h ? "X" : "");
      out.push(box(b.w, b.h, b.d, PAL[(seed + i * 3) % PAL.length], b.x + b.w / 2, y + b.h / 2, Dp / 2 - 0.35 - b.d / 2, drop));
    });
  };
  const top = (k: number) => boards[k] + 0.2;
  // bottom: a storage box and a stack of books lying flat
  out.push(rbox(4.0, 2.6, 3.2, 0.12, 0x7fb3c9, -2.3, top(0) + 1.3, -0.1));
  out.push(rbox(3.0, 0.6, 2.4, 0.08, 0x5f97b0, -2.3, top(0) + 2.55, -0.1)); // its lid
  [0x3f7fc4, 0xf2c14e, 0xe0584d].forEach((h, i) => out.push(box(2.6 - i * 0.2, 0.42, 2.1, h, 2.4 + i * 0.06, top(0) + 0.21 + i * 0.42, 0)));
  books(-W / 2 + 0.5, W / 2 - 0.5, top(1), 3);
  books(-W / 2 + 0.5, 1.6, top(2), 11);
  // a fish-food tub
  out.push(paint(new CylinderGeometry(0.75, 0.75, 1.6, 16), (_x, y, _z, o) => o.setHex(y > 0.45 ? 0xe0584d : 0xf6f1e4), true).translate(3.0, top(2) + 0.8, 0));
  books(-W / 2 + 0.5, -0.5, top(3), 23);
  books(-W / 2 + 0.5, W / 2 - 0.5, top(4), 31);
  // a little plant on the top shelf and one on top
  const plant = (x: number, y: number, s: number) => out.push(...pottedPlant(x, y, 0, s));
  plant(2.4, top(3), 1);
  plant(-3.0, H + 0.05, 1.3);
  return [{ lit: out }];
}

// ------------------------------------------------------------------ wardrobe

/** A tall four-door wardrobe in brown wood: the outer doors run full height, the middle two sit over four drawers. */
export function closet(W = 16, Dp = 4.2): Part[] {
  const H = 19.5, WOOD = 0x7b5a2c, PANEL = 0x85622f, out: BufferGeometry[] = [];
  // (back to the wall, standing on the floor: those sides are left out)
  out.push(rbox(W, H - 0.5, Dp - 0.2, 0.12, WOOD, 0, 0.5 + (H - 0.5) / 2, -0.1, 1, "zy"));
  out.push(box(W - 0.3, 0.5, Dp - 0.6, 0x4e3818, 0, 0.25, 0, "zy"));
  out.push(rbox(W + 0.3, 0.35, Dp + 0.1, 0.1, WOOD, 0, H, 0, 1, "z"));
  const dw = W / 4, front = Dp / 2;
  const door = (x: number, y0: number, y1: number) => {
    const h = y1 - y0;
    out.push(rbox(dw - 0.14, h, 0.25, 0.06, PANEL, x, y0 + h / 2, front, 1, "z"));
    out.push(box(dw - 0.9, h - 1.0, 0.08, 0x7d5a29, x, y0 + h / 2, front + 0.12, "z")); // shaker inset
  };
  for (let i = 0; i < 4; i++) {
    const x = -W / 2 + dw * (i + 0.5), outer = i === 0 || i === 3;
    door(x, outer ? 0.7 : 6.6, H - 0.35);
    const hx = x + (i < 2 ? 1 : -1) * (dw / 2 - 0.45);
    out.push(handle(hx, 11.2, front + 0.17, true));
    if (!outer) {
      for (let r = 0; r < 2; r++) {
        const y = 0.7 + r * 2.95 + 1.42;
        out.push(rbox(dw - 0.14, 2.8, 0.25, 0.06, PANEL, x, y, front, 1, "z"));
        out.push(handle(x, y, front + 0.17, false, 0.45));
      }
    }
  }
  return [{ lit: out }];
}

// ------------------------------------------------------------------ trash can

/** A small round plastic bin standing on the floor: open at the top, a few crumpled paper balls inside. */
export function trashCan(): BufferGeometry[] {
  const H = 3.0, R = 1.05, out: BufferGeometry[] = [];
  out.push(paint(new CylinderGeometry(R, R * 0.84, H, 20, 1, true).translate(0, H / 2, 0), (_x, y, _z, o) => o.setHex(0xd3d8dc).offsetHSL(0, 0, (y / H - 0.5) * 0.06), true));
  // the inside wall: the same tube turned inside out, a shade darker
  const inner = paint(new CylinderGeometry(R - 0.06, R * 0.84 - 0.06, H - 0.7, 20, 1, true).translate(0, H - (H - 0.7) / 2, 0), col(0x9aa1a7), true);
  const ip = inner.getAttribute("position") as BufferAttribute, inn = inner.getAttribute("normal") as BufferAttribute;
  for (let i = 0; i < ip.count; i += 3) {
    // swap two corners of each triangle so it faces inward, and turn its normals round
    for (const a of [ip, inn]) {
      const x = a.getX(i + 1), y = a.getY(i + 1), z = a.getZ(i + 1);
      a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2));
      a.setXYZ(i + 2, x, y, z);
    }
  }
  for (let i = 0; i < inn.count; i++) inn.setXYZ(i, -inn.getX(i), -inn.getY(i), -inn.getZ(i));
  out.push(inner);
  out.push(paint(new TorusGeometry(R - 0.02, 0.07, 5, 20).rotateX(Math.PI / 2).translate(0, H, 0), col(0xb9c0c6), true)); // rim
  out.push(paint(new CircleGeometry(R - 0.1, 20).rotateX(-Math.PI / 2).translate(0, 0.7, 0), col(0x6b7177))); // where the rubbish sits
  for (const [x, z, r] of [[-0.3, 0.2, 0.42], [0.35, -0.15, 0.38], [0.05, 0.4, 0.32]] as const) {
    const ball = new SphereGeometry(r, 7, 5);
    const bp = ball.getAttribute("position") as BufferAttribute;
    for (let i = 0; i < bp.count; i++) {
      const k = 1 + 0.18 * Math.sin(i * 2.3 + x * 9); // crumpled
      bp.setXYZ(i, bp.getX(i) * k, bp.getY(i) * k, bp.getZ(i) * k);
    }
    out.push(paint(ball.translate(x, 0.7 + r * 0.8, z), col(0xf1efe9)));
  }
  return out;
}

// ------------------------------------------------------------------ door and window (wall coordinates)

/** A closed panelled wooden door in a cream casing, from u0 to u1 along the wall, with its lever handle at the u1 side (or u0). */
export function door(u0: number, u1: number, h: number, cream: number, handleAtStart = false): BufferGeometry[] {
  const w = u1 - u0, mid = (u0 + u1) / 2, out: BufferGeometry[] = [];
  for (const u of [u0 - 0.28, u1 + 0.28]) out.push(rbox(0.55, h + 0.55, 0.32, 0.06, cream, u, (h + 0.55) / 2, 0.16));
  out.push(rbox(w + 1.1, 0.55, 0.32, 0.06, cream, mid, h + 0.28, 0.16));
  out.push(rbox(w, h - 0.08, 0.35, 0.05, 0xb27a4c, mid, h / 2 + 0.04, 0.2));
  out.push(rbox(w - 1.7, h * 0.36, 0.14, 0.07, 0x9c6a43, mid, h * 0.72, 0.42));
  out.push(rbox(w - 1.7, h * 0.36, 0.14, 0.07, 0x9c6a43, mid, h * 0.29, 0.42));
  const hu = handleAtStart ? u0 + 0.85 : u1 - 0.85, hv = 10.2, toMid = handleAtStart ? 1.3 : -1.3;
  out.push(paint(new CylinderGeometry(0.32, 0.32, 0.12, 14).rotateX(Math.PI / 2), col(0xd8dce0), true).translate(hu, hv, 0.43));
  out.push(bar([hu, hv, 0.45], [hu, hv, 0.8], 0.08, 0.08, 0xd8dce0, 8));
  out.push(bar([hu, hv, 0.78], [hu + toMid, hv, 0.8], 0.09, 0.08, 0xd8dce0, 8));
  return out;
}

/**
 * A white two-pane casement window in a wall opening (u0..u1, v0..v1) with a dark sill, and the view outside it (sky,
 * sun, clouds, hills and trees) set back behind the wall. Returns the frame, the view and the panes of glass.
 */
export function windowSet(u0: number, u1: number, v0: number, v1: number, cream: number) {
  const w = u1 - u0, h = v1 - v0, cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
  const WHITE = 0xf3f5f6, lit: BufferGeometry[] = [], glass: BufferGeometry[] = [];
  // the opening's reveal (the wall's depth) and the frame inside it
  // (their faces start just behind the wall's surface: level with it, they flickered against the wall round the opening)
  const depth = 1.0, rz = -0.03 - depth / 2;
  lit.push(box(w + 0.4, 0.2, depth, WHITE, cu, v1 + 0.1, rz), box(0.2, h, depth, WHITE, u0 - 0.1, cv, rz), box(0.2, h, depth, WHITE, u1 + 0.1, cv, rz));
  lit.push(box(w + 0.4, 0.2, depth, WHITE, cu, v0 - 0.1, rz));
  const fz = -0.55, ft = 0.55;
  lit.push(rbox(w, ft, 0.6, 0.08, WHITE, cu, v1 - ft / 2, fz), rbox(w, ft, 0.6, 0.08, WHITE, cu, v0 + ft / 2, fz));
  lit.push(rbox(ft, h, 0.6, 0.08, WHITE, u0 + ft / 2, cv, fz), rbox(ft, h, 0.6, 0.08, WHITE, u1 - ft / 2, cv, fz));
  // two sashes, each with its own frame and pane
  const sw = (w - ft * 2) / 2, sh = h - ft * 2, st = 0.45;
  for (const s of [-1, 1]) {
    const su = cu + (s * sw) / 2;
    lit.push(rbox(sw, st, 0.45, 0.07, WHITE, su, v1 - ft - st / 2, fz + 0.2), rbox(sw, st, 0.45, 0.07, WHITE, su, v0 + ft + st / 2, fz + 0.2));
    lit.push(rbox(st, sh, 0.45, 0.07, WHITE, su - sw / 2 + st / 2, cv, fz + 0.2), rbox(st, sh, 0.45, 0.07, WHITE, su + sw / 2 - st / 2, cv, fz + 0.2));
    glass.push(paint(new PlaneGeometry(sw - st * 2, sh - st * 2), col(0xffffff)).translate(su, cv, fz + 0.15));
  }
  // a silver handle on each sash, beside the meeting rails, and the dark sill
  for (const s of [-1, 1]) lit.push(rbox(0.22, 0.5, 0.16, 0.06, 0xc4c9cf, cu + s * 0.32, cv, fz + 0.5), rbox(0.16, 1.1, 0.12, 0.05, 0xc4c9cf, cu + s * 0.32, cv - 0.55, fz + 0.62));
  lit.push(rbox(w + 1.6, 0.32, 0.9, 0.08, 0x4a5563, cu, v0 - 0.12, 0.12)); // shallow: the tank stands just in front of it

  // (the view outside, which follows the time of day, is built by the room: see room.ts)
  return { lit, glass };
}
