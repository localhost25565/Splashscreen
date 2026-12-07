// Tank lid: a dark hood with a slim front strip. Shop thumbnail only: the in-tank lid is part of the stage.
import { BoxGeometry, BufferGeometry } from "three";
import { lerpHex, merge, paint } from "../geo";

export function lid(): BufferGeometry {
  return merge([
    paint(new BoxGeometry(5.6, 0.5, 2.4), (_x, y, _z, o) => lerpHex(0x2f3f49, 0x4a5d69, y / 0.5 + 0.5, o)).translate(0, 0.25, 0),
    paint(new BoxGeometry(5.4, 0.08, 0.06), (_x, _y, _z, o) => o.setHex(0xf3e3b0)).translate(0, 0.04, 1.2),
  ]);
}
