// Pineapple House: an aquarium-ornament pineapple hut. A quilted yellow-orange body with a diagonal diamond pattern,
// a crown of broad layered green leaves, an open arched doorway and porthole windows (navy frames with white studs,
// warm orange inside) and a blue elbow pipe on the side.
import { BufferGeometry, CatmullRomCurve3, CylinderGeometry, LatheGeometry, MathUtils, PlaneGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from "three";
import { lerpHex, merge, paint, solid } from "../geo";

const PROFILE: [number, number][] = [[0.5, 0], [0.57, 0.18], [0.59, 0.42], [0.55, 0.8], [0.46, 1.1], [0.33, 1.3], [0.16, 1.4], [0.01, 1.42]];
function rAt(y: number) {
  for (let i = 1; i < PROFILE.length; i++) {
    const [r0, y0] = PROFILE[i - 1];
    const [r1, y1] = PROFILE[i];
    if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return 0.01;
}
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

/** place a front-facing (+z) local piece on the body at angle a, height y */
function onBody(g: BufferGeometry, a: number, y: number, out = 0) {
  const slope = (rAt(y + 0.02) - rAt(y - 0.02)) / 0.04;
  const r = rAt(y) + out;
  return g.rotateX(Math.atan(slope)).rotateY(Math.PI / 2 - a).translate(Math.cos(a) * r, y, Math.sin(a) * r);
}

function porthole(a: number, y: number): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  out.push(onBody(paint(new CylinderGeometry(0.11, 0.11, 0.05, 20).rotateX(Math.PI / 2), (x, yy, _z, o) => lerpHex(0xb8361a, INSIDE, (x + yy) * 3 + 0.5, o)), a, y, -0.01));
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
  parts.push(paint(body, (x, y, z, o) => {
    const d = diamond(Math.atan2(z, x), y);
    lerpHex(0xf09a1c, 0xffc93a, MathUtils.clamp(0.3 + d * 0.8 + (y - 0.6) * 0.2, 0, 1), o);
    if (d < 0.16) o.lerp(lerpHex(0xb85e10, 0xb85e10, 0, o.clone()), 0.75 * (1 - d / 0.16));
  }, true));

  // arched doorway on the front: warm orange inside, navy frame with white studs
  const W = 0.2;
  const H = 0.36;
  // a fine grid squeezed into the arch shape, so it follows the curve of the body without dipping into it
  const hole = new PlaneGeometry(2 * W, H + W, 14, 18).translate(0, (H + W) / 2, 0);
  const hp = hole.getAttribute("position");
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i);
    let y = hp.getY(i);
    if (y > H) {
      const d = Math.hypot(x, y - H);
      if (d > W) {
        x *= W / d;
        y = H + (y - H) * (W / d);
      }
    }
    hp.setXYZ(i, x, y, Math.sqrt(Math.max(0, rAt(y) ** 2 - x * x)) + 0.055);
  }
  parts.push(paint(hole, (x, y, _z, o) => lerpHex(0x8a2a10, INSIDE, MathUtils.clamp(0.25 + y * 1.4 - Math.abs(x) * 1.5, 0, 1), o)));
  const framePts: Vector3[] = [];
  const surfZ = (x: number, y: number) => Math.sqrt(Math.max(0, rAt(y) ** 2 - x * x)) + 0.06;
  for (let i = 0; i <= 4; i++) framePts.push(new Vector3(-W, (H * i) / 4, 0));
  for (let i = 1; i < 12; i++) {
    const t = Math.PI - (i / 12) * Math.PI;
    framePts.push(new Vector3(Math.cos(t) * W, H + Math.sin(t) * W, 0));
  }
  for (let i = 0; i <= 4; i++) framePts.push(new Vector3(W, H - (H * i) / 4, 0));
  for (const v of framePts) v.z = surfZ(v.x, v.y);
  const frameCurve = new CatmullRomCurve3(framePts);
  parts.push(solid(new TubeGeometry(frameCurve, 48, 0.03, 8, false), NAVY));
  for (let k = 0; k <= 8; k++) {
    const v = frameCurve.getPointAt(0.03 + (k / 8) * 0.94);
    parts.push(solid(new SphereGeometry(0.014, 6, 5), 0xf2f2f2).translate(v.x, v.y, v.z + 0.028));
  }

  // porthole windows: front, both sides and the back
  parts.push(...porthole(FRONT, 0.92), ...porthole(FRONT + 1.35, 0.42), ...porthole(FRONT - 1.35, 0.42), ...porthole(FRONT + 2.6, 0.9), ...porthole(FRONT - 2.4, 0.55));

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
