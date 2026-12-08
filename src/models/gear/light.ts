// Tank light: a slim LED bar hanging in the air gap above the water, dark housing on top and a bright
// glowing face underneath. Origin = top centre of the bar.
//   Lv 1 plain cool-white face · Lv 2 an RGB rainbow strip · Lv 3 RGB strip plus a little day/night sensor dome
import { BoxGeometry, BufferGeometry, SphereGeometry } from "three";
import { lerpHex, merge, paint } from "../geo";

const RAINBOW = [0xff5a5a, 0xffb347, 0xfff06a, 0x6fe07a, 0x4de3d0, 0x6aa8ff, 0xc07bff];

export function light(tier = 1): BufferGeometry {
  const parts: BufferGeometry[] = [
    paint(new BoxGeometry(5.6, 0.14, 0.42), (_x, y, _z, o) => lerpHex(0x26323a, 0x51626e, y / 0.14 + 0.5, o)).translate(0, -0.07, 0),
    paint(new BoxGeometry(5.3, 0.04, 0.3), (x, _y, _z, o) => {
      if (tier < 2) return lerpHex(0xf4fbff, 0xcfeaff, Math.abs(x) / 2.65, o);
      // RGB: a smooth rainbow along the strip
      const k = (x / 5.3 + 0.5) * (RAINBOW.length - 1);
      const i = Math.min(RAINBOW.length - 2, Math.max(0, Math.floor(k)));
      lerpHex(RAINBOW[i], RAINBOW[i + 1], k - i, o);
    }).translate(0, -0.16, 0),
    // two hanger clips up to the lid
    ...[-2.2, 2.2].map((x) => paint(new BoxGeometry(0.12, 0.2, 0.12), (_x, _y, _z, o) => o.setHex(0x2f3a44)).translate(x, 0.08, 0)),
  ];
  // Lv 3: a small sensor dome on the front of the housing that "sees" day and night
  if (tier >= 3) parts.push(paint(new SphereGeometry(0.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), (_x, _y, _z, o) => o.setHex(0x9fd8ff), true).rotateX(Math.PI / 2).translate(1.5, -0.07, 0.21));
  return merge(parts);
}
