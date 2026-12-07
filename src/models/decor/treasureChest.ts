// Treasure Chest: wooden chest with gold trim, lid propped open on a heap of coins.
import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, IcosahedronGeometry, SphereGeometry } from "three";
import { lerpHex, merge, paint, solid } from "../geo";

export function treasureChest(): BufferGeometry {
  const wood = (_x: number, y: number, _z: number, o: Color) => lerpHex(0x5b3a22, 0x93633a, y / 0.8, o);
  const parts: BufferGeometry[] = [];
  parts.push(paint(new BoxGeometry(0.9, 0.4, 0.56), wood).translate(0, 0.2, 0));
  for (const x of [-0.3, 0.3]) parts.push(solid(new BoxGeometry(0.07, 0.42, 0.6), 0xd9a92a).translate(x, 0.2, 0));
  // coin heap + loose coins + a gem
  parts.push(paint(new SphereGeometry(0.32, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.3, 0.38, 0.7).translate(0, 0.4, 0.02), (_x, y, _z, o) => lerpHex(0xc9901c, 0xffe27a, (y - 0.4) / 0.12, o), true));
  parts.push(solid(new CylinderGeometry(0.07, 0.07, 0.015, 10), 0xffd84a).rotateZ(0.2).translate(0.4, 0.02, 0.42));
  parts.push(solid(new CylinderGeometry(0.07, 0.07, 0.015, 10), 0xffd84a).translate(0.27, 0.01, 0.5));
  parts.push(solid(new IcosahedronGeometry(0.07, 0), 0xe0245e).translate(-0.12, 0.5, 0.05));
  // lid: half cylinder hinged at the back, swung open
  const shell = new CylinderGeometry(0.28, 0.28, 0.9, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
  // inner face: a slightly smaller copy with flipped winding, so the open lid isn't see-through
  const inner = new CylinderGeometry(0.255, 0.255, 0.86, 16, 1, true, 0, Math.PI).rotateZ(Math.PI / 2);
  const flipped = inner.index!.array as Uint16Array;
  for (let i = 0; i < flipped.length; i += 3) [flipped[i + 1], flipped[i + 2]] = [flipped[i + 2], flipped[i + 1]];
  const lid = merge([paint(shell, wood, true), paint(inner, (_x, _y, _z, o) => o.setHex(0x3a2314), true)]);
  lid.translate(0, 0, 0.28);
  lid.rotateX(-1.2);
  lid.translate(0, 0.4, -0.28);
  parts.push(lid);
  // gold lock plate
  parts.push(solid(new BoxGeometry(0.1, 0.12, 0.03), 0xffd84a).translate(0, 0.34, 0.29));
  return merge(parts);
}
