// Pineapple House: SpongeBob's home. A plump orange pineapple covered in raised diamond scales, a big crown of curled
// green leaves, a round brown door with a frame, knob and doorstep, two round porthole windows, stepping stones
// and a little patch of sea flowers on a sandy mound.
import { BoxGeometry, BufferGeometry, ConeGeometry, CylinderGeometry, LatheGeometry, OctahedronGeometry, SphereGeometry, TorusGeometry, Vector2 } from "three";
import { lerpHex, merge, paint, rng, solid } from "../geo";
import { rod } from "./kit";

const PROFILE: [number, number][] = [[0.01, 0], [0.28, 0.015], [0.42, 0.12], [0.5, 0.38], [0.52, 0.65], [0.49, 0.95], [0.4, 1.2], [0.26, 1.36], [0.01, 1.42]];
/** body radius at height y (piecewise linear through the lathe profile) */
function rAt(y: number) {
  for (let i = 1; i < PROFILE.length; i++) {
    const [r0, y0] = PROFILE[i - 1];
    const [r1, y1] = PROFILE[i];
    if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return 0.01;
}
const slopeAt = (y: number) => (rAt(y + 0.02) - rAt(y - 0.02)) / 0.04;

function leaf(len: number, width: number, bend: number, spread: number, angle: number, topY: number, shade: number): BufferGeometry {
  const g = new ConeGeometry(width, len, 5, 6).translate(0, len / 2, 0).scale(1, 1, 0.45);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + bend * (p.getY(i) / len) ** 2 * len);
  g.rotateZ(-spread).rotateY(angle).translate(0, topY, 0);
  return paint(g, (_x, y, _z, o) => {
    lerpHex(0x1d6f30, shade ? 0x9be05a : 0x7acb4e, (y - topY) / (len * 0.9), o);
  }, true);
}

export function pineappleHouse(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const front = Math.PI / 2; // +z faces the player

  // sandy mound
  parts.push(paint(new SphereGeometry(1, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.75, 0.07, 0.66), (_x, y, _z, o) => lerpHex(0xcdb27a, 0xe6d39e, y / 0.07, o), true));

  // body: darker grooves, raised diamond scales on top
  const pts = PROFILE.map(([x, y]) => new Vector2(x, y));
  parts.push(paint(new LatheGeometry(pts, 28), (_x, y, _z, o) => {
    lerpHex(0xc4600d, 0xe08a22, y / 1.4, o);
    if (y < 0.1) o.lerp(lerpHex(0x7a4210, 0x7a4210, 0, o), 0.4);
  }, true));
  const rand = rng(7);
  const scaleGeo = new OctahedronGeometry(1, 0).scale(0.065, 0.056, 0.03);
  for (let row = 0, y = 0.13; y < 1.32; row++, y += 0.095) {
    const r = rAt(y);
    const n = Math.max(6, Math.round((Math.PI * 2 * r) / 0.135));
    for (let i = 0; i < n; i++) {
      const a = ((i + (row % 2) * 0.5) / n) * Math.PI * 2;
      const da = Math.abs(((a - front + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (y < 1.0 && da < 0.62) continue; // keep the front clear for the door and windows
      const k = 0.9 + rand() * 0.2;
      const b = paint(scaleGeo.clone(), (_x, _y, z, o) => {
        lerpHex(0xe8902a, 0xffd25a, (z / 0.03 + 1) / 2, o);
        o.multiplyScalar(k);
      });
      b.rotateX(Math.atan(slopeAt(y))).rotateY(Math.PI / 2 - a).translate(Math.cos(a) * (r + 0.004), y, Math.sin(a) * (r + 0.004));
      parts.push(b);
    }
  }

  // crown: layers of curled leaves, outer ones drooping
  const ring = (n: number, len: number, w: number, bend: number, spread: number, off: number, shadeSeed: number) => {
    for (let i = 0; i < n; i++) parts.push(leaf(len, w, bend, spread, (i / n) * Math.PI * 2 + off, 1.36, (i + shadeSeed) % 2));
  };
  ring(12, 0.62, 0.095, 0.22, 1.05, 0, 0);
  ring(9, 0.72, 0.09, 0.14, 0.62, 0.3, 1);
  ring(6, 0.8, 0.085, 0.07, 0.3, 0.7, 0);
  parts.push(leaf(0.9, 0.08, 0, 0, 0, 1.36, 1));

  // front door: frame, planks, knob, step
  const zDoor = rAt(0.33);
  parts.push(solid(new CylinderGeometry(0.165, 0.165, 0.06, 20).rotateX(Math.PI / 2).translate(0, 0.33, zDoor), 0x3b1f0c));
  parts.push(paint(new CylinderGeometry(0.15, 0.15, 0.07, 20).rotateX(Math.PI / 2).translate(0, 0.33, zDoor + 0.005), (x, _y, _z, o) => lerpHex(0x8a4a22, 0x6e3818, Math.abs(Math.sin(x * 26)), o)));
  for (const x of [-0.075, 0, 0.075]) parts.push(solid(new BoxGeometry(0.008, 2 * Math.sqrt(0.15 ** 2 - x * x) - 0.02, 0.01).translate(x, 0.33, zDoor + 0.042), 0x4a2610));
  parts.push(solid(new TorusGeometry(0.152, 0.012, 5, 22).translate(0, 0.33, zDoor + 0.035), 0x2e1708));
  parts.push(solid(new SphereGeometry(0.026, 8, 6), 0xf1d14a).translate(0.085, 0.31, zDoor + 0.075));
  parts.push(solid(new CylinderGeometry(0.2, 0.22, 0.05, 16).scale(1, 1, 0.8).translate(0, 0.025, zDoor + 0.13), 0xd8c9a8));
  for (const [z, x] of [[zDoor + 0.3, 0.04]]) parts.push(solid(new CylinderGeometry(0.075, 0.08, 0.025, 10).translate(x, 0.012, z), 0xcbbd9c));

  // round porthole windows
  for (const x of [-0.2, 0.2]) {
    const z = Math.sqrt(rAt(0.82) ** 2 - x * x);
    parts.push(solid(new CylinderGeometry(0.11, 0.11, 0.05, 18).rotateX(Math.PI / 2).translate(x, 0.82, z + 0.005), 0x9ed8f2));
    parts.push(solid(new SphereGeometry(0.03, 6, 5).scale(1, 0.6, 0.3), 0xe9f8ff).translate(x - 0.04, 0.87, z + 0.032));
    parts.push(solid(new TorusGeometry(0.11, 0.02, 6, 20).translate(x, 0.82, z + 0.03), 0xf5f1e6));
    parts.push(solid(new BoxGeometry(0.2, 0.012, 0.01).translate(x, 0.82, z + 0.032), 0xf5f1e6));
    parts.push(solid(new BoxGeometry(0.012, 0.2, 0.01).translate(x, 0.82, z + 0.032), 0xf5f1e6));
  }

  // sea flowers beside the door
  const flower = (x: number, z: number, h: number, petal: number, centre: number, lean: number) => {
    parts.push(rod([x, 0.04, z], [x + lean, h, z], 0.011, 0x3f9a3a, 5));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      parts.push(solid(new SphereGeometry(0.036, 6, 5).scale(1, 0.6, 1), petal).translate(x + lean + Math.cos(a) * 0.05, h + 0.005, z + Math.sin(a) * 0.05));
    }
    parts.push(solid(new SphereGeometry(0.03, 6, 5), centre).translate(x + lean, h + 0.015, z));
    parts.push(solid(new SphereGeometry(0.03, 6, 5).scale(1.6, 0.4, 0.8), 0x4faa44).translate(x + lean * 0.3 + 0.03, h * 0.45, z));
  };
  flower(-0.52, 0.42, 0.3, 0xf58bb8, 0xffd34a, 0.02);
  flower(-0.63, 0.3, 0.22, 0xb58cf0, 0xfff1a8, -0.02);
  flower(0.55, 0.38, 0.27, 0xff9a52, 0xffe27a, -0.015);
  flower(0.64, 0.25, 0.19, 0xf58bb8, 0xffd34a, 0.02);
  return merge(parts);
}
