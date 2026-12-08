// Shop thumbnails for the tank upgrades: a little glass tank with water, sized by the upgrade.
import { BoxGeometry, BufferGeometry, Color } from "three";
import { lerpHex, merge, paint } from "../geo";

export function tankKit(w: number, h: number, d: number): BufferGeometry {
  const t = 0.12;
  const frame = (hex: number) => (_x: number, _y: number, _z: number, o: Color) => o.setHex(hex);
  const dark = frame(0x23313a);
  return merge([
    // water
    paint(new BoxGeometry(w, h, d), (_x, y, _z, o) => lerpHex(0x3e93ad, 0x8ad0e4, y / h + 0.5, o)).translate(0, h / 2, 0),
    // sand
    paint(new BoxGeometry(w, 0.25, d), (_x, _y, _z, o) => o.setHex(0xd8bc82)).translate(0, 0.12, 0),
    // frame: base, top rim and corner posts
    paint(new BoxGeometry(w + t * 2, 0.16, d + t * 2), dark).translate(0, -0.08, 0),
    paint(new BoxGeometry(w + t * 2, 0.14, d + t * 2), dark).translate(0, h + 0.07, 0),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => paint(new BoxGeometry(t, h, t), dark).translate(sx * (w / 2 + t / 2), h / 2, sz * (d / 2 + t / 2)))),
  ]);
}
