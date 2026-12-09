// Pineapple House: an aquarium-ornament pineapple hut. A quilted yellow-orange body with a diagonal diamond pattern,
// a crown of broad layered green leaves, an open arched doorway into a hollow inside and porthole windows (navy frames with white studs,
// warm orange inside) and a blue elbow pipe on the side.
import { BufferGeometry, CatmullRomCurve3, CircleGeometry, CylinderGeometry, Float32BufferAttribute, LatheGeometry, MathUtils, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from "three";
import { lerpHex, merge, paint, solid, tris } from "../geo";

const PROFILE: [number, number][] = [[0.5, 0], [0.57, 0.18], [0.59, 0.42], [0.55, 0.8], [0.46, 1.1], [0.33, 1.3], [0.16, 1.4], [0.01, 1.42]];
function rAt(y: number) {
  for (let i = 1; i < PROFILE.length; i++) {
    const [r0, y0] = PROFILE[i - 1];
    const [r1, y1] = PROFILE[i];
    if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return 0.01;
}
const IN = 0.88; // the inner shell's size relative to the outside
const NAVY = 0x1f2f6e;
const INSIDE = 0xe2541e;
const FRONT = Math.PI / 2; // +z faces the player

/** diamond grid value: 0 on a groove, 1 in the middle of a diamond */
function diamond(a: number, y: number) {
  const u = a * (4.5 / Math.PI) + y * 3.2;
  const v = a * (4.5 / Math.PI) - y * 3.2;
  const du = Math.abs(u - Math.round(u));
  const dv = Math.abs(v - Math.round(v));
  return Math.min(du, dv) * 2;
}

/** Remove the triangles of a (non-indexed) shell that fall inside the front arched doorway. */
const WINDOWS: [number, number][] = [[FRONT, 0.92], [FRONT + 1.35, 0.42], [FRONT - 1.35, 0.42], [FRONT + 2.6, 0.9], [FRONT - 2.4, 0.55]];
const HOLE = 0.1;
/** true when a point on the body (angle a round it, height y, radius r) lies inside one of the porthole windows */
function inWindow(cx: number, cy: number, cz: number) {
  const a = Math.atan2(cz, cx), r = Math.hypot(cx, cz);
  for (const [wa, wy] of WINDOWS) {
    const da = Math.atan2(Math.sin(a - wa), Math.cos(a - wa)) * r;
    if (Math.hypot(da, cy - wy) < HOLE) return true;
  }
  return false;
}

function cutDoor(g: BufferGeometry, W: number, H: number): BufferGeometry {
  const src = g.index ? g.toNonIndexed() : g;
  const names = ["position", "normal", "color"] as const;
  const attrs = names.map((n) => src.getAttribute(n));
  const keep: number[][] = names.map(() => []);
  const p = attrs[0];
  for (let t = 0; t < p.count; t += 3) {
    let cx = 0, cy = 0, cz = 0;
    for (let k = 0; k < 3; k++) {
      cx += p.getX(t + k) / 3;
      cy += p.getY(t + k) / 3;
      cz += p.getZ(t + k) / 3;
    }
    const inArch = cz > 0 && (cy < H ? Math.abs(cx) < W : Math.hypot(cx, cy - H) < W);
    if (inArch || inWindow(cx, cy, cz)) continue;
    for (let k = 0; k < 3; k++) attrs.forEach((a, j) => keep[j].push(a.getX(t + k), a.getY(t + k), a.getZ(t + k)));
  }
  const out = new BufferGeometry();
  names.forEach((n, j) => out.setAttribute(n, new Float32BufferAttribute(keep[j], 3)));
  return out;
}

/** place a front-facing (+z) local piece on the body at angle a, height y */
function onBody(g: BufferGeometry, a: number, y: number, out = 0) {
  const slope = (rAt(y + 0.02) - rAt(y - 0.02)) / 0.04;
  const r = rAt(y) + out;
  return g.rotateX(Math.atan(slope)).rotateY(Math.PI / 2 - a).translate(Math.cos(a) * r, y, Math.sin(a) * r);
}

function porthole(a: number, y: number): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  // a real opening through the wall: a short tube lines it (seen from inside the tube, so its faces point inward)
  const depth = rAt(y) * (1 - IN) + 0.03;
  const tube = new CylinderGeometry(HOLE + 0.005, HOLE + 0.005, depth, 20, 1, true).rotateX(Math.PI / 2);
  const ix = tube.index!.array as Uint16Array;
  for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
  out.push(onBody(paint(tube, (_x, _yy, z, o) => lerpHex(0xa8401a, INSIDE, z / depth + 0.5, o)), a, y, -(rAt(y) * (1 - IN)) / 2));
  out.push(onBody(solid(new TorusGeometry(0.118, 0.026, 8, 24), NAVY), a, y, 0.012));
  for (let k = 0; k < 6; k++) {
    const t = (k / 6) * Math.PI * 2 + 0.3;
    out.push(onBody(solid(new SphereGeometry(0.012, 6, 5), 0xf2f2f2).translate(Math.cos(t) * 0.118, Math.sin(t) * 0.118, 0.026), a, y, 0.012));
  }
  return out;
}

function leaf(len: number, width: number, spread: number, angle: number, baseY: number, light: number): BufferGeometry {
  const g = new SphereGeometry(1, 14, 10).scale(0.04, len / 2, width).translate(0, len / 2, 0);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const t = MathUtils.clamp((p.getY(i) - len * 0.45) / (len * 0.55), 0, 1);
    p.setZ(i, p.getZ(i) * (1 - 0.6 * t ** 2)); // rounded, slightly pointed tip
    p.setX(i, p.getX(i) + 0.05 * (p.getY(i) / len) ** 2); // slight outward curl
  }
  g.rotateZ(-spread).rotateY(angle).translate(0, baseY, 0);
  return paint(g, (_x, y, _z, o) => lerpHex(0x4f9a52, light, (y - baseY) / (len * 0.8), o), true);
}

export function pineappleHouse(): BufferGeometry {
  const parts: BufferGeometry[] = [];

  // body: smooth lathe with quilted diamonds (grooves pressed in, colour darker along them)
  const pts: Vector2[] = [];
  for (let i = 0; i <= 48; i++) {
    const y = (i / 48) * 1.42;
    pts.push(new Vector2(Math.max(0.01, rAt(y)), y));
  }
  const body = new LatheGeometry(pts, 64);
  const bp = body.getAttribute("position");
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i);
    const y = bp.getY(i);
    const z = bp.getZ(i);
    const d = diamond(Math.atan2(z, x), y);
    const k = 1 + 0.025 * (Math.sqrt(d) - 0.6) * MathUtils.clamp(y / 0.1, 0, 1) * MathUtils.clamp((1.38 - y) / 0.15, 0, 1);
    bp.setXYZ(i, x * k, y, z * k);
  }
  const W = 0.2; // doorway half-width
  const H = 0.36; // height where the arch starts
  parts.push(cutDoor(paint(body, (x, y, z, o) => {
    const d = diamond(Math.atan2(z, x), y);
    lerpHex(0xf09a1c, 0xffc93a, MathUtils.clamp(0.3 + d * 0.8 + (y - 0.6) * 0.2, 0, 1), o);
    if (d < 0.16) o.lerp(lerpHex(0xb85e10, 0xb85e10, 0, o.clone()), 0.75 * (1 - d / 0.16));
  }, true), W, H));

  // the inside: a thinner shell facing inward, a floor, and a lining through the thickness of the doorway
  const innerPts: Vector2[] = [];
  for (let i = 48; i >= 0; i--) {
    const y = (i / 48) * 1.38;
    innerPts.push(new Vector2(Math.max(0.01, rAt(y) * IN), y));
  }
  parts.push(cutDoor(paint(new LatheGeometry(innerPts, 48), (_x, y, _z, o) => lerpHex(0x8a2a10, INSIDE, y / 1.2, o), true), W, H));
  parts.push(paint(new CircleGeometry(rAt(0) * IN, 32).rotateX(-Math.PI / 2).translate(0, 0.01, 0), (x, _y, z, o) => lerpHex(0x6a200c, 0x9a3414, 1 - Math.hypot(x, z) / 0.45, o)));

  // arched doorway on the front: navy frame with white studs
  const framePts: Vector3[] = [];
  const surfZ = (x: number, y: number) => Math.sqrt(Math.max(0, rAt(y) ** 2 - x * x)) + 0.01;
  for (let i = 0; i <= 4; i++) framePts.push(new Vector3(-W, (H * i) / 4, 0));
  for (let i = 1; i < 12; i++) {
    const t = Math.PI - (i / 12) * Math.PI;
    framePts.push(new Vector3(Math.cos(t) * W, H + Math.sin(t) * W, 0));
  }
  for (let i = 0; i <= 4; i++) framePts.push(new Vector3(W, H - (H * i) / 4, 0));
  for (const v of framePts) v.z = surfZ(v.x, v.y);
  const frameCurve = new CatmullRomCurve3(framePts);
  // lining: a strip through the wall all round the doorway, seen from both sides
  const lining: number[] = [];
  for (let k = 0; k < 40; k++) {
    const a0 = frameCurve.getPointAt(k / 40);
    const a1 = frameCurve.getPointAt((k + 1) / 40);
    const zin = (v: Vector3) => Math.sqrt(Math.max(0, (rAt(v.y) * IN) ** 2 - v.x * v.x)) - 0.01;
    const o0 = [a0.x, a0.y, a0.z], o1 = [a1.x, a1.y, a1.z];
    const i0 = [a0.x, a0.y, zin(a0)], i1 = [a1.x, a1.y, zin(a1)];
    lining.push(...o0, ...o1, ...i1, ...o0, ...i1, ...i0, ...o0, ...i1, ...o1, ...o0, ...i0, ...i1);
  }
  parts.push(paint(tris(lining), (_x, y, _z, o) => lerpHex(0xa8401a, INSIDE, y / 0.6, o)));
  parts.push(solid(new TubeGeometry(frameCurve, 48, 0.036, 8, false), NAVY));
  for (let k = 0; k <= 8; k++) {
    const v = frameCurve.getPointAt(0.03 + (k / 8) * 0.94);
    parts.push(solid(new SphereGeometry(0.014, 6, 5), 0xf2f2f2).translate(v.x, v.y, v.z + 0.034));
  }

  // porthole windows: front, both sides and the back
  for (const [a, y] of WINDOWS) parts.push(...porthole(a, y));

  // blue elbow pipe on the right side
  const pa = 0.35;
  const py = 1.02;
  const base = new Vector3(Math.cos(pa) * (rAt(py) - 0.03), py, Math.sin(pa) * (rAt(py) - 0.03));
  const elbow = base.clone().add(new Vector3(Math.cos(pa), 0, Math.sin(pa)).multiplyScalar(0.18));
  const top = elbow.clone().add(new Vector3(0, 0.22, 0));
  const pipe = new CatmullRomCurve3([base, base.clone().lerp(elbow, 0.6), elbow.clone().add(new Vector3(0, 0.05, 0)).lerp(elbow, 0.3), elbow.clone().add(new Vector3(0, 0.08, 0)), top]);
  parts.push(paint(new TubeGeometry(pipe, 24, 0.045, 12, false), (_x, y, _z, o) => lerpHex(0x1d3a9a, 0x3157c8, (y - py) / 0.25, o), true));
  parts.push(solid(new CylinderGeometry(0.06, 0.05, 0.06, 14).translate(top.x, top.y, top.z), 0x2446b0));
  parts.push(solid(new CylinderGeometry(0.035, 0.035, 0.062, 12).translate(top.x, top.y + 0.002, top.z), 0x0f1d4a));

  // crown: broad layered leaves, outer ones opening wide
  const ring = (n: number, len: number, w: number, spread: number, off: number, light: number) => {
    for (let i = 0; i < n; i++) parts.push(leaf(len, w, spread, (i / n) * Math.PI * 2 + off, 1.3, light));
  };
  ring(7, 0.62, 0.27, 1.05, 0, 0x9ed08a);
  ring(6, 0.7, 0.26, 0.7, 0.45, 0x96cc82);
  ring(5, 0.72, 0.22, 0.38, 0.9, 0xa8d894);
  ring(3, 0.7, 0.18, 0.12, 0.2, 0xb2e09e);
  return merge(parts);
}
