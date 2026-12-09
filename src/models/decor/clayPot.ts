// Clay Pot: a terracotta pot lying on its side: a hollow hideout small pets can swim into.
// One lathe runs up the outside, over the lip and back down the inside, so the wall has thickness and the inside shows.
import { BufferGeometry, Color, LatheGeometry, Vector2 } from "three";
import { lerpHex, paint } from "../geo";

const OUTER: [number, number][] = [[0, 0], [0.18, 0], [0.3, 0.1], [0.37, 0.36], [0.31, 0.58], [0.27, 0.64], [0.34, 0.66], [0.34, 0.76], [0.27, 0.76]];
const INNER: [number, number][] = [[0.25, 0.72], [0.24, 0.64], [0.28, 0.58], [0.33, 0.36], [0.26, 0.13], [0.15, 0.05], [0, 0.05]];

function outerAt(y: number) {
  let r = 0;
  for (let i = 1; i < OUTER.length; i++) {
    const [r0, y0] = OUTER[i - 1];
    const [r1, y1] = OUTER[i];
    if (y >= Math.min(y0, y1) && y <= Math.max(y0, y1) && y1 !== y0) r = Math.max(r, r0 + ((r1 - r0) * (y - y0)) / (y1 - y0));
  }
  return r;
}

export function clayPot(): BufferGeometry {
  const pts = [...OUTER, ...INNER].map(([x, y]) => new Vector2(x, y));
  const body = paint(new LatheGeometry(pts, 24), (x, y, z, o) => {
    const inside = Math.hypot(x, z) < outerAt(y) - 0.02 && y < 0.75;
    if (inside) {
      // darker the deeper in
      lerpHex(0x4a1c0c, 0x9a4626, y / 0.74, o);
      return;
    }
    lerpHex(0x8f3f22, 0xd47a48, y / 0.76, o);
    if (y > 0.66) o.lerp(new Color(0xe7a074), 0.3);
    o.multiplyScalar(0.92 + 0.08 * Math.sin(Math.atan2(z, x) * 5));
  }, true);
  body.rotateX(Math.PI / 2 - 0.12);
  body.translate(0, 0.36, -0.3);
  return body;
}
