// Sunken Statue: an ancient stone head on a pedestal, green with algae at the bottom.
import * as THREE from "three";
import { lerpHex, merge, paint } from "../geo";

export function sunkenStatue(): THREE.BufferGeometry {
  const stone = (_x: number, y: number, _z: number, o: THREE.Color) => {
    lerpHex(0x58704a, 0xa9aaa2, (y - 0.1) / 1.2, o);
  };
  const dark = (_x: number, _y: number, _z: number, o: THREE.Color) => o.setHex(0x2a2f2c);
  const parts: THREE.BufferGeometry[] = [];
  parts.push(paint(new THREE.BoxGeometry(0.9, 0.18, 0.7), stone).translate(0, 0.09, 0));
  const head = new THREE.CylinderGeometry(0.34, 0.4, 1.4, 4).rotateY(Math.PI / 4).scale(1, 1, 0.78).translate(0, 0.88, 0);
  parts.push(paint(head, stone));
  parts.push(paint(new THREE.BoxGeometry(0.62, 0.14, 0.2), stone).translate(0, 1.25, 0.26));
  parts.push(paint(new THREE.BoxGeometry(0.13, 0.42, 0.2), stone).translate(0, 0.98, 0.3));
  parts.push(paint(new THREE.BoxGeometry(0.34, 0.07, 0.12), stone).translate(0, 0.66, 0.28));
  for (const x of [-0.16, 0.16]) parts.push(paint(new THREE.BoxGeometry(0.14, 0.08, 0.05), dark).translate(x, 1.17, 0.3));
  parts.push(paint(new THREE.BoxGeometry(0.34, 0.07, 0.1), stone).translate(0, 0.66, 0.29));
  return merge(parts);
}
