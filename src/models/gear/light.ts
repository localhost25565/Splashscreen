// Tank light: a slim LED bar hanging just under the lid, dark housing on top and a bright
// cool-white glowing face underneath. Origin = top centre of the bar.
import * as THREE from "three";
import { lerpHex, merge, paint } from "../geo";

export function light(): THREE.BufferGeometry {
  return merge([
    paint(new THREE.BoxGeometry(5.6, 0.14, 0.42), (_x, y, _z, o) => lerpHex(0x26323a, 0x51626e, y / 0.14 + 0.5, o)).translate(0, -0.07, 0),
    paint(new THREE.BoxGeometry(5.3, 0.04, 0.3), (x, _y, _z, o) => lerpHex(0xf4fbff, 0xcfeaff, Math.abs(x) / 2.65, o)).translate(0, -0.16, 0),
    // two hanger clips up to the lid
    ...[-2.2, 2.2].map((x) => paint(new THREE.BoxGeometry(0.12, 0.2, 0.12), (_x, _y, _z, o) => o.setHex(0x2f3a44)).translate(x, 0.08, 0)),
  ]);
}
