// Tiny shared shapes for the instanced particle systems (bubbles, food, algae, waste).
import { BufferAttribute, BufferGeometry, CircleGeometry, IcosahedronGeometry, SphereGeometry } from "three";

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
 * An algae film on glass: thin and see-through, thickest in the middle and thinning to nothing at an uneven edge, with a
 * grainy, uneven surface and a few specks growing out beyond it. Vertex colours carry brightness (the instance colour is the
 * green or brown) and alpha, so it stays one cheap instanced mesh.
 */
function algaePatch() {
  const rnd = (n: number) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const SEG = 28, RINGS = [0, 0.4, 0.75, 1], ALPHA = [0.8, 0.78, 0.6, 0], pos: number[] = [], col: number[] = [], idx: number[] = [];
  const edge = (a: number) => 0.84 + 0.1 * Math.sin(a * 3 + 1.3) + 0.07 * Math.sin(a * 5 + 4.1) + 0.05 * Math.sin(a * 9 + 0.4);
  const vert = (x: number, y: number, b: number, al: number) => {
    pos.push(x, y, 0);
    col.push(b, b, b, al);
  };
  vert(0, 0, 0.96, ALPHA[0]);
  for (let r = 1; r < RINGS.length; r++) {
    for (let k = 0; k < SEG; k++) {
      const a = (k / SEG) * Math.PI * 2, rr = RINGS[r] * edge(a);
      vert(Math.cos(a) * rr, Math.sin(a) * rr, 0.74 + rnd(r * 100 + k) * 0.3 - r * 0.04, ALPHA[r]); // grainy: each point a little lighter or darker
    }
  }
  const at = (r: number, k: number) => (r === 0 ? 0 : 1 + (r - 1) * SEG + (k % SEG));
  for (let k = 0; k < SEG; k++) {
    idx.push(0, at(1, k), at(1, k + 1));
    for (let r = 1; r < RINGS.length - 1; r++) idx.push(at(r, k), at(r + 1, k), at(r + 1, k + 1), at(r, k), at(r + 1, k + 1), at(r, k + 1));
  }
  // specks growing out beyond the film
  for (let i = 0; i < 12; i++) {
    const a = rnd(i * 3 + 1) * Math.PI * 2, d = 0.95 + rnd(i * 3 + 2) * 0.55, s = 0.04 + rnd(i * 3 + 3) * 0.07, c = pos.length / 3;
    vert(Math.cos(a) * d, Math.sin(a) * d, 0.85, 0.7);
    for (let k = 0; k < 6; k++) vert(Math.cos(a) * d + Math.cos((k / 6) * Math.PI * 2) * s, Math.sin(a) * d + Math.sin((k / 6) * Math.PI * 2) * s, 0.78, 0.15);
    for (let k = 0; k < 6; k++) idx.push(c, c + 1 + k, c + 1 + ((k + 1) % 6));
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(col), 4));
  g.setIndex(idx);
  return g;
}

export const SHARED = {
  bubble: new IcosahedronGeometry(1, 3),
  pellet: new IcosahedronGeometry(1, 1),
  flake: new CircleGeometry(1, 6),
  algae: algaePatch(),
  waste: new SphereGeometry(1, 6, 4),
};
