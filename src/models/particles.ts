// Tiny shared shapes for the instanced particle systems (bubbles, food, algae, waste).
import { BufferAttribute, BufferGeometry, CircleGeometry, IcosahedronGeometry, SphereGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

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

/**
 * An algae patch in the game's soft, vertex-painted style: a darker lumpy blob with a lighter smaller one on it and a tiny
 * glint, each shading smoothly from a bright middle to a deeper rim. The colours are brightness only (the instance colour
 * is the green or brown), so the patch reads as a rounded, slimy film rather than a flat sticker.
 */
function algaePatch() {
  const layer = (scale: number, ox: number, oy: number, sx: number, sy: number, mid: number, rim: number) => {
    const g = blob(28).scale(scale * sx, scale * sy, 1).translate(ox, oy, 0);
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.fill(i === 0 ? mid : rim, i * 3, i * 3 + 3);
    g.setAttribute("color", new BufferAttribute(c, 3));
    g.deleteAttribute("uv");
    g.deleteAttribute("normal");
    return g;
  };
  return mergeGeometries([
    layer(1, 0, 0, 1, 1, 0.95, 0.62),
    layer(0.68, -0.05, 0.06, 1, 1, 1.12, 0.88),
    layer(0.2, -0.3, 0.32, 1.25, 0.8, 1.45, 1.35),
  ]) as BufferGeometry;
}

export const SHARED = {
  bubble: new IcosahedronGeometry(1, 3),
  pellet: new IcosahedronGeometry(1, 1),
  flake: new CircleGeometry(1, 6),
  algae: algaePatch(),
  waste: new SphereGeometry(1, 6, 4),
};
