// Shared gear piece: an upright glass thermostat tube with a dark cap.
import { BufferGeometry, CylinderGeometry } from "three";
import { lerpHex, merge, paint } from "../geo";

export function thermoTube(bottom: number, top: number): BufferGeometry {
  return merge([
    paint(new CylinderGeometry(0.1, 0.1, 2.0, 12), (_x, y, _z, o) => lerpHex(bottom, top, (y + 1) / 2, o), true).translate(0, 1.0, 0),
    paint(new CylinderGeometry(0.13, 0.13, 0.3, 12), (_x, _y, _z, o) => o.setHex(0x2f3a44), true).translate(0, 2.1, 0),
  ]);
}
