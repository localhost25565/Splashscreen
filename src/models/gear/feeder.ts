// Auto feeder: a small clip-on box that sits on the tank's rim, with a food hopper on top and a
// chute that drops a pinch of flakes into the water. Origin = bottom centre of the box.
import { BoxGeometry, BufferGeometry, CylinderGeometry } from "three";
import { lerpHex, merge, paint } from "../geo";

export function feeder(): BufferGeometry {
  return merge([
    // body
    paint(new BoxGeometry(0.62, 0.34, 0.5), (_x, y, _z, o) => lerpHex(0xe9eef0, 0xc9d3d8, y / 0.34 + 0.5, o)).translate(0, 0.17, 0),
    // food hopper (warm flake colour showing through)
    paint(new CylinderGeometry(0.2, 0.24, 0.38, 14), (_x, y, _z, o) => lerpHex(0xf2a65a, 0xffd9a0, y / 0.38 + 0.5, o), true).translate(0, 0.53, 0),
    // lid
    paint(new CylinderGeometry(0.22, 0.22, 0.06, 14), (_x, _y, _z, o) => o.setHex(0x3f6f9a), true).translate(0, 0.75, 0),
    // little status light and dial on the front
    paint(new BoxGeometry(0.08, 0.05, 0.02), (_x, _y, _z, o) => o.setHex(0x59d98e)).translate(-0.18, 0.2, 0.26),
    paint(new CylinderGeometry(0.07, 0.07, 0.03, 10), (_x, _y, _z, o) => o.setHex(0x3f6f9a), true).rotateX(Math.PI / 2).translate(0.14, 0.2, 0.26),
    // chute pointing down into the water
    paint(new BoxGeometry(0.2, 0.2, 0.2), (_x, _y, _z, o) => o.setHex(0xaab8c0)).translate(0, -0.1, 0.12),
  ]);
}
