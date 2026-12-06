// Driftwood: a twisty branch rising from the gravel with two side twigs.
import * as THREE from "three";
import { lerpHex, merge, paint } from "../geo";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function driftwood(): THREE.BufferGeometry {
  const woodC = (_x: number, y: number, _z: number, o: THREE.Color) => lerpHex(0x5a3b26, 0xa57a52, y, o);
  const trunk = new THREE.CatmullRomCurve3([v(-0.8, 0.05, 0), v(-0.3, 0.3, 0.1), v(0.2, 0.55, -0.05), v(0.65, 1.05, 0.05)]);
  const twigA = new THREE.CatmullRomCurve3([v(-0.1, 0.4, 0.05), v(-0.35, 0.75, 0.1), v(-0.45, 1.0, 0)]);
  const twigB = new THREE.CatmullRomCurve3([v(0.3, 0.6, 0), v(0.6, 0.55, 0.2), v(0.85, 0.65, 0.3)]);
  return merge([
    paint(new THREE.TubeGeometry(trunk, 12, 0.11, 7, false), woodC, true),
    paint(new THREE.TubeGeometry(twigA, 6, 0.06, 6, false), woodC, true),
    paint(new THREE.TubeGeometry(twigB, 6, 0.05, 6, false), woodC, true),
  ]);
}
