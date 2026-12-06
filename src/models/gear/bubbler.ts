// Air Bubbler: a round air stone on the gravel with a thin air line running up to the lid.
import * as THREE from "three";
import { lerpHex, merge, paint } from "../geo";

export function bubbler(): THREE.BufferGeometry {
  return merge([
    paint(new THREE.CylinderGeometry(0.22, 0.26, 0.16, 14), (_x, y, _z, o) => lerpHex(0x5f7d8f, 0x9ab8c6, y + 0.5, o), true).translate(0, 0.08, 0),
    paint(new THREE.CylinderGeometry(0.025, 0.025, 4.4, 6), (_x, _y, _z, o) => o.setHex(0xd7f0f6), true).translate(0.18, 2.3, -0.2),
  ]);
}
