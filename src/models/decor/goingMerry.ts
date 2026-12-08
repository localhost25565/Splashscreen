// Going Merry: a little caravel with a sheep figurehead, two masts and square sails with a skull flag.
import { BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry, SphereGeometry } from "three";
import { lerpHex, merge, paint, solid } from "../geo";

export function goingMerry(): BufferGeometry {
  const wood = (_x: number, y: number, _z: number, o: Color) => {
    lerpHex(0x6b3f22, 0xb07a45, (y + 0.1) / 0.5, o);
    o.multiplyScalar(0.88 + 0.12 * Math.sin(y * 46));
  };
  const parts: BufferGeometry[] = [];
  // hull: half ellipsoid, flat deck on top
  parts.push(paint(new SphereGeometry(1, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.95, 0.42, 0.34), wood, true));
  parts.push(paint(new CircleGeometry(1, 20).rotateX(-Math.PI / 2).scale(0.95, 1, 0.34), (_x, _y, _z, o) => o.setHex(0x8a5a30)));
  // raised stern cabin + railing
  parts.push(paint(new BoxGeometry(0.4, 0.26, 0.46), wood).translate(-0.62, 0.13, 0));
  parts.push(solid(new BoxGeometry(0.42, 0.04, 0.5), 0x4a2c16).translate(-0.62, 0.28, 0));
  // curved bow post
  parts.push(paint(new CylinderGeometry(0.04, 0.06, 0.5, 6).rotateZ(-1.0), wood).translate(0.98, 0.08, 0));
  // sheep figurehead: fluffy white head, tan face, two horns
  parts.push(solid(new SphereGeometry(0.19, 12, 10), 0xfff6e2).translate(1.08, 0.27, 0));
  parts.push(solid(new SphereGeometry(0.1, 10, 8).scale(1.2, 1, 0.9), 0xe8c791).translate(1.23, 0.24, 0));
  for (const s of [-1, 1]) {
    parts.push(solid(new SphereGeometry(0.035, 6, 6), 0x1a1420).translate(1.3, 0.27, s * 0.05));
    parts.push(solid(new ConeGeometry(0.04, 0.16, 6).rotateX(s * 1.1), 0xf0d9a0).translate(1.06, 0.39, s * 0.14));
  }
  // portholes
  for (const x of [-0.3, 0, 0.3])
    for (const s of [-1, 1]) parts.push(solid(new CylinderGeometry(0.045, 0.045, 0.03, 10).rotateX(Math.PI / 2), 0x20161a).translate(x, -0.04, s * 0.335 * Math.sqrt(1 - (x / 0.95) ** 2 - 0.02)));
  // masts, yards, sails
  const mastMat = (_x: number, y: number, _z: number, o: Color) => lerpHex(0x5c3d24, 0x8f6a44, y / 1.8, o);
  for (const [mx, h] of [[0.28, 1.8], [-0.35, 1.4]] as const) {
    parts.push(paint(new CylinderGeometry(0.03, 0.045, h, 7).translate(mx, h / 2, 0), mastMat));
    const w = h * 0.5;
    parts.push(solid(new CylinderGeometry(0.02, 0.02, w + 0.1, 6).rotateX(Math.PI / 2).translate(mx, h * 0.86, 0), 0x6e4c2e));
    const sail = paint(new BoxGeometry(0.02, h * 0.5, w).translate(mx + 0.05, h * 0.58, 0), (_x, y, _z, o) => lerpHex(0xefe6c8, 0xffffff, (y - h * 0.3) / (h * 0.5), o));
    const sp = sail.getAttribute("position") as BufferAttribute;
    for (let i = 0; i < sp.count; i++) sp.setX(i, sp.getX(i) + 0.07 * Math.cos((sp.getZ(i) / w) * Math.PI));
    sail.computeVertexNormals();
    parts.push(sail);
  }
  // skull-and-crossbones mark (straw hat skull) on the big sail
  parts.push(solid(new SphereGeometry(0.1, 10, 8).scale(0.25, 1, 1), 0x20161a).translate(0.4, 1.0, 0));
  parts.push(solid(new CylinderGeometry(0.115, 0.115, 0.012, 14).rotateZ(Math.PI / 2).scale(1, 1, 1.5), 0xe7b84a).translate(0.4, 1.12, 0));
  parts.push(solid(new SphereGeometry(0.06, 8, 6).scale(0.4, 1, 1), 0xe7b84a).translate(0.4, 1.17, 0));
  // pennant at the top
  parts.push(solid(new BoxGeometry(0.01, 0.1, 0.22), 0x20161a).translate(0.28, 1.8, 0.12));
  const all = merge(parts);
  all.rotateZ(0.06);
  all.translate(0, 0.38, 0);
  return all;
}
