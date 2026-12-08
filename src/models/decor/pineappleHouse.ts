// Pineapple House: a big orange pineapple home with a round door, two porthole windows and a leafy crown.
import { BufferGeometry, Color, ConeGeometry, CylinderGeometry, LatheGeometry, SphereGeometry, TorusGeometry, Vector2 } from "three";
import { lerpHex, merge, paint, solid } from "../geo";

export function pineappleHouse(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const pts = [[0.01, 0], [0.3, 0.02], [0.43, 0.25], [0.46, 0.6], [0.4, 0.95], [0.26, 1.2], [0.01, 1.28]].map(([x, y]) => new Vector2(x, y));
  // orange body with a diamond-like bump pattern darkening the grooves
  parts.push(paint(new LatheGeometry(pts, 18), (x, y, z, o) => {
    lerpHex(0xe6821c, 0xf6b53a, y / 1.28, o);
    const ang = Math.atan2(z, x);
    const diamond = Math.abs(Math.sin(ang * 4.5 + y * 7)) * Math.abs(Math.sin(ang * 4.5 - y * 7));
    o.multiplyScalar(0.78 + 0.22 * diamond);
  }, true));
  // crown of green leaves
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const tilt = i % 2 ? 0.45 : 0.25;
    const leaf = paint(new ConeGeometry(0.08, 0.7 + (i % 3) * 0.1, 5).translate(0, 0.38, 0).rotateZ(tilt).rotateY(a), (_x, y, _z, o) => lerpHex(0x2f8f3a, 0x7ad65a, y / 0.9, o));
    parts.push(leaf.translate(0, 1.22, 0));
  }
  parts.push(solid(new ConeGeometry(0.09, 0.8, 5).translate(0, 0.4, 0), 0x3aa646).translate(0, 1.22, 0));
  // round door (facing +z) with a brass knob
  parts.push(solid(new CylinderGeometry(0.15, 0.15, 0.05, 16).rotateX(Math.PI / 2), 0x6a3a1a).translate(0, 0.3, 0.43));
  parts.push(solid(new SphereGeometry(0.02, 6, 6), 0xf1d14a).translate(0.07, 0.3, 0.47));
  // round porthole windows with frames, set on the body
  for (const [x, y] of [[-0.19, 0.78], [0.19, 0.78]] as const) {
    const z = Math.sqrt(0.44 * 0.44 - x * x) + 0.03;
    parts.push(solid(new CylinderGeometry(0.1, 0.1, 0.05, 14).rotateX(Math.PI / 2), 0x9fd8f5).translate(x, y, z));
    parts.push(solid(new TorusGeometry(0.1, 0.016, 6, 16), 0xf3f0e6).translate(x, y, z + 0.025));
  }
  void Color;
  const g = merge(parts);
  return g;
}
