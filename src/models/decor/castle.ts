// Castle: lilac keep with two round towers and a center turret, blue cone roofs,
// an arched door and tower windows.
import * as THREE from "three";
import { lerpHex, merge, paint } from "../geo";

export function castle(): THREE.BufferGeometry {
  const wallC = (_x: number, y: number, _z: number, o: THREE.Color) => lerpHex(0xb9a9c9, 0xe9e1f0, y / 2, o);
  const roofC = (_x: number, y: number, _z: number, o: THREE.Color) => lerpHex(0x4f7fe0, 0x9fc4ff, (y - 1.3) / 0.8, o);
  const dark = (_x: number, _y: number, _z: number, o: THREE.Color) => o.setHex(0x2b2140);
  const parts: THREE.BufferGeometry[] = [];
  // keep
  parts.push(paint(new THREE.BoxGeometry(0.9, 1.1, 0.7, 1, 1, 1), wallC).translate(0, 0.55, 0));
  // side towers + roofs
  for (const x of [-0.6, 0.6]) {
    parts.push(paint(new THREE.CylinderGeometry(0.24, 0.27, 1.5, 12), wallC, true).translate(x, 0.75, 0));
    parts.push(paint(new THREE.ConeGeometry(0.32, 0.6, 12), roofC, true).translate(x, 1.8, 0));
  }
  // center turret
  parts.push(paint(new THREE.CylinderGeometry(0.2, 0.22, 0.6, 12), wallC, true).translate(0, 1.35, 0));
  parts.push(paint(new THREE.ConeGeometry(0.28, 0.5, 12), roofC, true).translate(0, 1.9, 0));
  // arched door + windows
  parts.push(paint(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12, 1, false, 0, Math.PI), dark).rotateX(Math.PI / 2).translate(0, 0.35, 0.36));
  parts.push(paint(new THREE.BoxGeometry(0.36, 0.35, 0.04), dark).translate(0, 0.18, 0.36));
  for (const x of [-0.6, 0.6]) parts.push(paint(new THREE.BoxGeometry(0.1, 0.18, 0.04), dark).translate(x, 1.05, 0.26));
  return merge(parts);
}
