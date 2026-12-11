// Tiny shared shapes for the instanced particle systems (bubbles, food, algae, waste).
import { CircleGeometry, IcosahedronGeometry, SphereGeometry } from "three";

/** an irregular, lumpy patch (not a neat circle): the rim wobbles in and out */
function blob(seg: number) {
  const g = new CircleGeometry(1, seg);
  const p = g.attributes.position;
  for (let i = 1; i < p.count; i++) {
    const a = Math.atan2(p.getY(i), p.getX(i));
    const r = 0.86 + 0.1 * Math.sin(a * 3 + 1.3) + 0.07 * Math.sin(a * 5 + 4.1) + 0.04 * Math.sin(a * 8 + 0.4);
    p.setXY(i, p.getX(i) * r, p.getY(i) * r);
  }
  return g;
}

export const SHARED = {
  bubble: new IcosahedronGeometry(1, 3),
  pellet: new IcosahedronGeometry(1, 1),
  flake: new CircleGeometry(1, 6),
  algae: blob(28),
  waste: new SphereGeometry(1, 6, 4),
};
