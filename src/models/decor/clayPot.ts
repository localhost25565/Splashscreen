// Clay Pot: a terracotta pot lying on its side: a cozy hideout.
import { BufferGeometry, CircleGeometry, Color, LatheGeometry, Vector2 } from "three";
import { lerpHex, merge, paint } from "../geo";

export function clayPot(): BufferGeometry {
  const pts = [
    [0.01, 0], [0.18, 0], [0.3, 0.1], [0.37, 0.36], [0.31, 0.58], [0.27, 0.64], [0.34, 0.66], [0.34, 0.76], [0.27, 0.76],
  ].map(([x, y]) => new Vector2(x, y));
  const body = paint(new LatheGeometry(pts, 20), (x, y, z, o) => {
    lerpHex(0x8f3f22, 0xd47a48, y / 0.76, o);
    if (y > 0.66) o.lerp(new Color(0xe7a074), 0.3);
    o.multiplyScalar(0.92 + 0.08 * Math.sin(Math.atan2(z, x) * 5));
  }, true);
  const inner = paint(new CircleGeometry(0.27, 18).rotateX(-Math.PI / 2).translate(0, 0.72, 0), (_x, _y, _z, o) => o.setHex(0x2a120a));
  const g = merge([body, inner]);
  g.rotateX(Math.PI / 2 - 0.12);
  g.translate(0, 0.36, -0.3);
  return g;
}
