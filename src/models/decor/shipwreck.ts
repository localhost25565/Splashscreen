// Shipwreck: a half-buried wooden hull with portholes, a broken mast and a ragged sail.
import { BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, CylinderGeometry, Group, SphereGeometry } from "three";
import { lerpHex, merge, paint, solid } from "../geo";

export function shipwreck(): BufferGeometry {
  const planks = (_x: number, y: number, _z: number, o: Color) => {
    lerpHex(0x4a2f1c, 0x8a5e3a, (y + 0.5) / 0.5, o);
    o.multiplyScalar(0.85 + 0.15 * Math.sin(y * 38));
  };
  const parts: BufferGeometry[] = [];
  const hull = new SphereGeometry(1, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1.1, 0.5, 0.45);
  parts.push(paint(hull, planks, true));
  parts.push(paint(new CircleGeometry(1, 20).rotateX(-Math.PI / 2).scale(1.1, 1, 0.45), (_x, _y, _z, o) => o.setHex(0x30200f)));
  // stern cabin + bow post
  parts.push(paint(new BoxGeometry(0.5, 0.32, 0.6), planks).translate(-0.7, 0.12, 0));
  parts.push(paint(new CylinderGeometry(0.05, 0.07, 0.7, 6).rotateZ(-1.1), planks).translate(1.2, 0.05, 0));
  // portholes on both sides
  for (const x of [-0.35, 0.05, 0.45])
    for (const s of [-1, 1]) parts.push(solid(new CylinderGeometry(0.06, 0.06, 0.03, 10).rotateX(Math.PI / 2), 0x1a1420).translate(x, -0.14, s * 0.435 * Math.sqrt(1 - (x / 1.1) ** 2 - 0.08)));
  // mast, yard and sail
  const mast = new Group();
  const m = paint(new CylinderGeometry(0.035, 0.05, 1.6, 7).translate(0, 0.8, 0), (_x, y, _z, o) => lerpHex(0x5c3d24, 0x8f6a44, y / 1.6, o));
  const yard = paint(new CylinderGeometry(0.025, 0.025, 0.95, 6).rotateX(Math.PI / 2).translate(0, 1.35, 0), (_x, _y, _z, o) => o.setHex(0x6e4c2e));
  const sail = paint(new BoxGeometry(0.02, 0.8, 0.85).translate(0.03, 0.9, 0), (_x, y, _z, o) => lerpHex(0xcbbf9d, 0xefe6c8, (y - 0.5) / 0.8, o));
  const sp = sail.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < sp.count; i++) if (sp.getY(i) < 0.55) sp.setY(i, sp.getY(i) + 0.14 * (Math.sin(sp.getZ(i) * 14) * 0.5 + 0.5));
  sail.computeVertexNormals();
  for (const g of [m, yard, sail]) {
    g.rotateZ(-0.22);
    g.translate(0.15, 0.05, 0);
    parts.push(g);
  }
  void mast;
  const all = merge(parts);
  all.rotateZ(0.16);
  all.translate(0, 0.2, 0);
  return all;
}
